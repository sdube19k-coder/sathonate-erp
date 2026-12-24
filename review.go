package main

import (
	"crypto/rand"
	"errors"
	"strings"
	"time"
)

type MissedShift struct{ ID, Employee, Start, End, Reason, Status, Reviewer string }
type Renewal struct{ DealID, Date, Notes string }
type Reviews struct {
	Corrections []MissedShift
	Renewals    map[string]Renewal
}

func (s *State) reviewView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	var requests []MissedShift
	for _, x := range s.Corrections {
		if x.Employee == me || has(p, "People") {
			requests = append(requests, x)
		}
	}
	v["corrections"] = requests
	var list []Renewal
	for _, d := range s.Deals {
		if d.Stage == "Won" && (s.owned(d, me) || has(p, "Delivery")) {
			if r, ok := s.Renewals[d.ID]; ok {
				list = append(list, r)
			}
		}
	}
	v["renewals"] = list
	if has(p, "Admin") {
		var owners []string
		for k, u := range s.Users {
			if !u.Disabled && has(s.Roles[u.Role], "Sales") && s.Portals[k] == "" {
				owners = append(owners, k)
			}
		}
		v["salesTeam"] = owners
		var available []map[string]string
		for _, d := range s.Deals {
			available = append(available, map[string]string{"ID": d.ID, "Client": d.Client, "Project": d.Project, "Owner": d.Owner})
		}
		v["assignable"] = available
	}
}
func (s *State) reviewAction(q Request, me, now string) error {
	can := func(k string) bool { return has(s.Roles[s.Users[me].Role], k) }
	switch q.Action {
	case "reassign", "renewal":
		for i, d := range s.Deals {
			if d.ID != q.Target {
				continue
			}
			if q.Action == "reassign" {
				u, ok := s.Users[q.Email]
				if !ok || !can("Admin") || u.Disabled || !has(s.Roles[u.Role], "Sales") || s.Portals[q.Email] != "" || q.Email == d.Owner {
					return bad
				}
				s.Deals[i].Owner = q.Email
				return nil
			}
			if d.Stage != "Won" || !validDate(q.Start) || (!s.owned(d, me) && !can("Delivery")) {
				return bad
			}
			if s.Renewals == nil {
				s.Renewals = map[string]Renewal{}
			}
			s.Renewals[d.ID] = Renewal{d.ID, q.Start, q.Name}
			return nil
		}
	case "missingShift":
		loc := time.FixedZone("IST", 19800)
		a, e := time.ParseInLocation("2006-01-02T15:04", q.Start, loc)
		b, f := time.ParseInLocation("2006-01-02T15:04", q.End, loc)
		n, _ := time.Parse(time.RFC3339, now)
		if e != nil || f != nil || !a.Before(b) || b.After(n) || b.Sub(a) > 24*time.Hour || strings.TrimSpace(q.Name) == "" {
			return errors.New("Provide a reason and a completed shift of up to 24 hours in IST")
		}
		x := MissedShift{rand.Text(), me, a.Format(time.RFC3339), b.Format(time.RFC3339), q.Name, "Pending", ""}
		if err := s.checkShift(x); err != nil {
			return err
		}
		for _, c := range s.Corrections {
			if c.Employee == me && c.Status == "Pending" && c.Start < x.End && c.End > x.Start {
				return errors.New("A pending request overlaps this shift")
			}
		}
		s.Corrections = append(s.Corrections, x)
		return nil
	case "reviewShift":
		if !can("People") || !has([]string{"Approved", "Rejected"}, q.Name) {
			return bad
		}
		for i, x := range s.Corrections {
			if x.ID == q.Target && x.Employee != me && x.Status == "Pending" {
				if q.Name == "Approved" {
					if err := s.checkShift(x); err != nil {
						return err
					}
					s.Shifts = append(s.Shifts, Shift{x.Employee, x.Start, x.End})
				}
				s.Corrections[i].Status = q.Name
				s.Corrections[i].Reviewer = me
				return nil
			}
		}
	}
	return bad
}
func (s *State) checkShift(x MissedShift) error {
	if x.Start[:7] <= s.Closed {
		return errors.New("Accounting period closed")
	}
	for _, r := range s.Payroll {
		if r.Employee == x.Employee && r.Status != "Draft" && r.Month >= x.Start[:7] && r.Month <= x.End[:7] {
			return errors.New("Payroll already approved for this period")
		}
	}
	a, _ := time.Parse(time.RFC3339, x.Start)
	b, _ := time.Parse(time.RFC3339, x.End)
	for _, list := range [][]Shift{s.Shifts, s.Pauses} {
		for _, y := range list {
			if y.Employee != x.Employee {
				continue
			}
			start, _ := time.Parse(time.RFC3339, y.Start)
			end, _ := time.Parse(time.RFC3339, y.End)
			if start.Before(b) && (y.End == "" || end.After(a)) {
				return errors.New("Overlaps an existing shift or break")
			}
		}
	}
	return nil
}
