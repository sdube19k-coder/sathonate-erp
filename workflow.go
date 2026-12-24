package main

import (
	"crypto/rand"
	"errors"
	"golang.org/x/crypto/bcrypt"
	"strings"
	"time"
)

type Rule struct {
	Source, Stage, Action        string
	Delay                        int
	Minimum                      int64
	Disabled                     bool
	ID, Trigger, Title, Priority string
	Days                         int
}
type Workflow struct {
	Rules   []Rule
	Portals map[string]string
	Hidden  map[string][]string
}

func (s *State) portalView(me string) map[string]any {
	id := s.Portals[me]
	v := map[string]any{"me": me, "portal": true, "version": s.Version}
	for _, d := range s.Deals {
		if d.ID == id && d.Stage == "Won" {
			v["project"] = map[string]string{"Client": d.Client, "Project": d.Project, "Progress": d.Progress}
		}
	}
	var bills []map[string]any
	for _, b := range s.Bills {
		if b.DealID == id && b.Signer != "" {
			bills = append(bills, map[string]any{"Invoice": b, "Number": b.Number, "Due": b.Due, "Total": b.Total, "Paid": b.Paid, "Description": b.Description})
		}
	}
	v["bills"] = bills
	archives := map[string]string{}
	for _, b := range s.Bills {
		if b.DealID == id && b.Signer != "" {
			archives[b.ID] = s.Archives[b.ID]
		}
	}
	v["archives"] = archives
	var milestones []map[string]string
	for _, x := range s.Work {
		if x.DealID == id && x.Kind == "Milestone" {
			milestones = append(milestones, map[string]string{"Title": x.Title, "Due": x.Due, "Status": x.Status})
		}
	}
	v["milestones"] = milestones
	var tickets []map[string]string
	for _, w := range s.Work {
		if w.DealID == id && w.Kind == "Ticket" && w.Author == me {
			tickets = append(tickets, map[string]string{"Title": w.Title, "Status": w.Status})
		}
	}
	v["tickets"] = tickets
	return v
}
func (s *State) workflowView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	v["hidden"] = s.Hidden[me]
	if has(p, "Admin") {
		v["rules"] = s.Rules
		v["portals"] = s.Portals
	}
	if has(p, "Finance") {
		var available []Quote
		for _, q := range s.Quotes {
			if q.Status != "Accepted" {
				continue
			}
			used := false
			for _, b := range s.Bills {
				if b.QuoteID == q.ID {
					used = true
				}
			}
			if !used {
				q.Evidence = ""
				available = append(available, q)
			}
		}
		v["accepted"] = available
	}
	var entries []TimeEntry
	for _, h := range s.Hours {
		if h.Employee == me || has(p, "People") {
			entries = append(entries, h)
		}
	}
	v["entries"] = entries
}
func (s *State) workflowAction(q Request, me, now string) error {
	can := func(p string) bool { return has(s.Roles[s.Users[me].Role], p) }
	bad := errors.New("Invalid request or insufficient access")
	switch q.Action {
	case "dashboard":
		if s.Hidden == nil {
			s.Hidden = map[string][]string{}
		}
		s.Hidden[me] = q.Permissions
		return nil
	case "portal":
		if !can("Admin") || !strings.Contains(q.Email, "@") || len(q.Password) < 12 || len(q.Password) > 72 {
			return bad
		}
		if _, ok := s.Users[q.Email]; ok {
			return errors.New("Email already in use")
		}
		for _, d := range s.Deals {
			if d.ID == q.Target && d.Stage == "Won" {
				h, e := bcrypt.GenerateFromPassword([]byte(q.Password), 12)
				if e != nil {
					return e
				}
				if s.Portals == nil {
					s.Portals = map[string]string{}
				}
				s.Portals[q.Email] = d.ID
				s.Users[q.Email] = Account{User: User{Name: d.Client, Role: "Client"}, Hash: string(h)}
				return nil
			}
		}
	case "requestSupport":
		id := s.Portals[me]
		if id == "" || strings.TrimSpace(q.Name) == "" {
			return bad
		}
		t, _ := time.Parse(time.RFC3339, now)
		s.Work = append(s.Work, Work{ID: rand.Text(), DealID: id, Title: q.Name, Kind: "Ticket", Priority: "Normal", Due: t.AddDate(0, 0, 2).Format(time.DateOnly), Status: "Open", Author: me, Created: now})
		return nil
	case "rule":
		r := q.Rule
		if !can("Admin") || !has([]string{"New deal", "Quote saved", "Deal won", "Delivered", "Stage changed", "Close date reached"}, r.Trigger) || r.Days < 0 || r.Days > 365 || strings.TrimSpace(r.Title) == "" || !has([]string{"Normal", "High", "Urgent"}, r.Priority) {
			return bad
		}
		if !has([]string{"", "Lead", "Qualified", "Proposal", "Negotiation", "Won"}, r.Stage) || r.Delay < 0 || r.Delay > 365 || r.Minimum < 0 || len(r.Title) > 250 || !has([]string{"", "Create task", "Update next action", "Notify owner"}, r.Action) {
			return bad
		}
		r.Disabled = false
		r.ID = rand.Text()
		s.Rules = append(s.Rules, r)
		return nil
	case "removeRule":
		if !can("Admin") {
			return bad
		}
		for i, r := range s.Rules {
			if r.ID == q.Target {
				s.Rules[i].Disabled = !r.Disabled
				for j, x := range s.Executions {
					if x.Rule.ID == r.ID && x.Status == "Scheduled" {
						s.Executions[j].Status = "Cancelled"
					}
				}
				return nil
			}
		}
	case "reviewTime":
		if !can("People") || !has([]string{"Approved", "Rejected"}, q.Name) {
			return bad
		}
		for i, h := range s.Hours {
			if h.ID != "" && h.ID == q.Target && h.Employee != me && h.Status == "Pending" {
				if s.lockedPay(h.Employee, h.Date[:7]) {
					return bad
				}
				s.Hours[i].Status = q.Name
				s.Hours[i].Reviewer = me
				return nil
			}
		}
	}
	return bad
}
