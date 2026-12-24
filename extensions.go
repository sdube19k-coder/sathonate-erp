package main

import (
	"bytes"
	"encoding/base64"
	"encoding/csv"
	"errors"
	"fmt"
	"golang.org/x/crypto/bcrypt"
	"image/png"
	"strings"
)

type Receipt struct {
	BillID, When, By string
	Amount           int64
}
type Change struct{ DealID, When, Stage string }
type Extensions struct {
	Stamp      string
	Signatures map[string]string
	Pauses     []Shift
	Receipts   []Receipt
	Changes    []Change
}

func (s *State) seal(q Request, me string) error {
	u := s.Users[me]
	p := s.Roles[u.Role]
	if !has(p, "Sign") || q.Name == "Stamp" && !has(p, "Admin") || !has([]string{"Stamp", "Signature"}, q.Name) || bcrypt.CompareHashAndPassword([]byte(u.Hash), []byte(q.Password)) != nil {
		return bad
	}
	if q.End != "" {
		data, e := base64.StdEncoding.DecodeString(q.End)
		if e != nil || len(data) > 45000 {
			return errors.New("Use a PNG up to 45 KB")
		}
		cfg, e := png.DecodeConfig(bytes.NewReader(data))
		if e != nil || cfg.Width > 1600 || cfg.Height > 1000 {
			return errors.New("Use a PNG up to 1600 × 1000")
		}
		im, e := png.Decode(bytes.NewReader(data))
		if e != nil {
			return bad
		}
		var dst bytes.Buffer
		if png.Encode(&dst, im) != nil || dst.Len() > 60000 {
			return errors.New("Use a smaller image")
		}
		q.End = base64.StdEncoding.EncodeToString(dst.Bytes())
	}
	if q.Name == "Stamp" {
		s.Stamp = q.End
	} else {
		if s.Signatures == nil {
			s.Signatures = map[string]string{}
		}
		s.Signatures[me] = q.End
	}
	return nil
}
func (s *State) pause(me, action, now string) error {
	for i, x := range s.Pauses {
		if x.Employee == me && x.End == "" {
			if action != "resume" && action != "out" {
				return errors.New("End the break before starting a new shift")
			}
			s.Pauses[i].End = now
			if action == "resume" {
				s.Shifts = append(s.Shifts, Shift{me, now, ""})
			}
			return nil
		}
	}
	if action == "resume" {
		return bad
	}
	if action == "in" {
		return s.punch(me, action, now)
	}
	if e := s.punch(me, "out", now); e != nil {
		return e
	}
	if action == "pause" {
		s.Pauses = append(s.Pauses, Shift{me, now, ""})
	}
	return nil
}
func (s *State) punch(me, action, now string) error {
	for i, x := range s.Shifts {
		if x.Employee == me && x.End == "" {
			if action != "out" {
				return bad
			}
			s.Shifts[i].End = now
			return nil
		}
	}
	if action != "in" {
		return bad
	}
	s.Shifts = append(s.Shifts, Shift{me, now, ""})
	return nil
}
func (s *State) leads(raw, me string) ([]Deal, error) {
	if !has(s.Roles[s.Users[me].Role], "Sales") {
		return nil, bad
	}
	r := csv.NewReader(strings.NewReader(strings.TrimPrefix(raw, "\ufeff")))
	r.FieldsPerRecord = 5
	rows, e := r.ReadAll()
	if e != nil {
		return nil, e
	}
	if len(rows) < 2 || len(rows) > 251 || strings.Join(rows[0], ",") != "Client,Project,Contact,Source,Value INR" {
		return nil, errors.New("Use the template header and 1–250 leads")
	}
	key := func(a, b string) [2]string { return [2]string{clean(a), clean(b)} }
	seen := map[[2]string]bool{}
	for _, d := range s.Deals {
		seen[key(d.Client, d.Project)] = true
	}
	var list []Deal
	for i, row := range rows[1:] {
		for j, v := range row {
			row[j] = strings.TrimSpace(v)
		}
		n, err := amountInPaise(row[4])
		k := key(row[0], row[1])
		if err != nil || row[0] == "" || row[1] == "" || row[2] == "" {
			return nil, fmt.Errorf("Row %d needs client, project, contact and a valid INR amount", i+2)
		}
		if seen[k] {
			return nil, fmt.Errorf("Row %d duplicates a client and project", i+2)
		}
		seen[k] = true
		list = append(list, Deal{Client: row[0], Project: row[1], Contact: row[2], Source: row[3], Value: n, Stage: "Lead"})
	}
	return list, nil
}
func (s *State) extraView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	if has(p, "Sign") {
		v["hasStamp"] = s.Stamp != ""
		if has(p, "Admin") {
			v["stamp"] = s.Stamp
		}
		v["signature"] = s.Signatures[me]
	}
	var pauses []Shift
	for _, x := range s.Pauses {
		if x.Employee == me || has(p, "People") {
			pauses = append(pauses, x)
		}
	}
	v["pauses"] = pauses
	if has(p, "Finance") || has(p, "Sign") {
		v["receipts"] = s.Receipts
	}
	visible := map[string]bool{}
	deals, _ := v["deals"].([]Deal)
	for _, d := range deals {
		visible[d.ID] = true
	}
	var list []Change
	for _, x := range s.Changes {
		if visible[x.DealID] {
			list = append(list, x)
		}
	}
	v["changes"] = list
}
