package main

import (
	"encoding/csv"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var rupees = regexp.MustCompile("^[0-9]{1,12}([.][0-9]{1,2})?$")

func amountInPaise(s string) (int64, error) {
	if !rupees.MatchString(s) {
		return 0, errors.New("use INR without separators and at most two decimal places")
	}
	whole, part, _ := strings.Cut(s, ".")
	return strconv.ParseInt(whole+(part + "00")[:2], 10, 64)
}

// Validate every row before posting. A failure rolls back the enclosing workspace transaction.
func (s *State) importPayments(raw, me, now string) error {
	if !has(s.Roles[s.Users[me].Role], "Payroll") {
		return errors.New("Payroll access required")
	}
	reader := csv.NewReader(strings.NewReader(strings.TrimPrefix(raw, "\ufeff")))
	reader.FieldsPerRecord = 4
	rows, e := reader.ReadAll()
	if e != nil || len(rows) < 2 || len(rows) > 251 || strings.Join(rows[0], ",") != "Employee,Month,Net INR,Reference" {
		return errors.New("Use Employee,Month,Net INR,Reference and 1–250 settlement rows")
	}
	used := map[string]bool{}
	seen := map[string]bool{}
	for _, r := range s.Payroll {
		if r.Reference != "" {
			used[clean(r.Reference)] = true
		}
	}
	var requests []Request
	for i, row := range rows[1:] {
		email := strings.ToLower(strings.TrimSpace(row[0]))
		month := row[1]
		n, err := amountInPaise(row[2])
		ref := clean(row[3])
		if err != nil || ref == "" || used[ref] || len(ref) > 128 {
			return fmt.Errorf("line %d has an invalid amount or duplicate reference", i+2)
		}
		used[ref] = true
		id := ""
		for _, r := range s.Payroll {
			if r.Employee == email && r.Month == month && email != me && r.Status == "Approved" && r.Base+r.Bonus-r.Deductions-r.TDS == n {
				id = r.ID
				break
			}
		}
		if id == "" || seen[id] {
			return fmt.Errorf("line %d must match a distinct approved payment for another employee", i+2)
		}
		seen[id] = true
		requests = append(requests, Request{Action: "payReview", Name: "Settled", Target: id, End: ref})
	}
	for _, q := range requests {
		if err := s.peopleAction(q, me, now); err != nil {
			return err
		}
	}
	return nil
}
