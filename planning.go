package main

import (
	"crypto/rand"
	"errors"
	"strings"
)

type ContactPerson struct {
	ID, Account, Name, Email, Position string
	Suppressed                         bool
}
type ChecklistItem struct{ ID, Employee, Kind, Title, Due, Completed, Reviewer string }
type Planning struct {
	Contacts      []ContactPerson
	Checklist     []ChecklistItem
	Dependencies  map[string]string
	Goals         map[string]map[string]int64
	CalendarMonth map[string]string
}

func accountKey(d Deal) string {
	if d.AccountID != "" {
		return d.AccountID
	}
	return d.ID
}
func (s *State) planningView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	accounts := map[string]bool{}
	if has(p, "Sales") {
		for _, d := range s.Deals {
			if d.Owner == me {
				accounts[accountKey(d)] = true
			}
		}
	}
	var contacts []ContactPerson
	for _, c := range s.Contacts {
		if accounts[c.Account] {
			contacts = append(contacts, c)
		}
	}
	v["contacts"] = contacts
	var list []ChecklistItem
	for _, c := range s.Checklist {
		if c.Employee == me || has(p, "People") {
			list = append(list, c)
		}
	}
	v["checklist"] = list
	if has(p, "Admin") {
		v["goals"] = s.Goals
	}
	if has(p, "Sales") {
		v["myGoals"] = s.Goals[me]
	}
	v["calendarMonth"] = s.CalendarMonth[me]
	visible := map[string]bool{}
	for _, w := range s.operationsView(me).Work {
		visible[w.ID] = true
	}
	deps := map[string]string{}
	for k, d := range s.Dependencies {
		if visible[k] && visible[d] {
			deps[k] = d
		}
	}
	v["dependencies"] = deps
}
func (s *State) planningAction(q Request, me, now string) error {
	can := func(k string) bool { return has(s.Roles[s.Users[me].Role], k) }
	switch q.Action {
	case "calendar":
		if q.Start != "" && !monthOK(q.Start) {
			return bad
		}
		if s.CalendarMonth == nil {
			s.CalendarMonth = map[string]string{}
		}
		s.CalendarMonth[me] = q.Start
		return nil
	case "goal":
		u, ok := s.Users[q.Email]
		if !ok || u.Disabled || !can("Admin") || !has(s.Roles[u.Role], "Sales") || !monthOK(q.Start) || q.Amount <= 0 || q.Amount > 1e14 {
			return bad
		}
		if s.Goals == nil {
			s.Goals = map[string]map[string]int64{}
		}
		if s.Goals[q.Email] == nil {
			s.Goals[q.Email] = map[string]int64{}
		}
		s.Goals[q.Email][q.Start] = q.Amount
		return nil
	case "checkItem":
		u, ok := s.Users[q.Email]
		if !ok || u.Disabled || s.Portals[q.Email] != "" || !can("People") || !has([]string{"Onboarding", "Exit"}, q.Start) || !validDate(q.End) || strings.TrimSpace(q.Name) == "" {
			return bad
		}
		s.Checklist = append(s.Checklist, ChecklistItem{ID: rand.Text(), Employee: q.Email, Kind: q.Start, Title: q.Name, Due: q.End})
		return nil
	case "checkDone", "checkReview":
		for i, c := range s.Checklist {
			if c.ID != q.Target {
				continue
			}
			if q.Action == "checkDone" && c.Employee == me && c.Completed == "" {
				s.Checklist[i].Completed = now
				return nil
			}
			if q.Action == "checkReview" && can("People") && c.Employee != me && c.Completed != "" && c.Reviewer == "" {
				s.Checklist[i].Reviewer = me
				return nil
			}
		}
	case "addContact", "suppressContact":
		for _, d := range s.Deals {
			if d.ID != q.Target || !s.owned(d, me) {
				continue
			}
			k := accountKey(d)
			for i, c := range s.Contacts {
				if c.Account != k {
					continue
				}
				if q.Action == "suppressContact" && c.ID == q.End {
					s.Contacts[i].Suppressed = true
					return nil
				}
				if c.Email == q.Email {
					return errors.New("Duplicate account contact")
				}
			}
			if q.Action != "addContact" || strings.TrimSpace(q.Name) == "" || !strings.Contains(q.Email, "@") {
				return bad
			}
			s.Contacts = append(s.Contacts, ContactPerson{rand.Text(), k, q.Name, q.Email, q.Team, false})
			return nil
		}
	case "dependency":
		work := map[string]Work{}
		for _, w := range s.operationsView(me).Work {
			if w.Kind != "Follow-up" {
				work[w.ID] = w
			}
		}
		w, ok := work[q.Target]
		if !ok || !can("Delivery") || w.Status == "Done" {
			return bad
		}
		if q.Name == "" {
			delete(s.Dependencies, q.Target)
			return nil
		}
		parent, ok := work[q.Name]
		if !ok || parent.DealID != w.DealID {
			return errors.New("Choose work from the same project")
		}
		for k := q.Name; k != ""; k = s.Dependencies[k] {
			if k == q.Target {
				return errors.New("Dependency cycle")
			}
		}
		if s.Dependencies == nil {
			s.Dependencies = map[string]string{}
		}
		s.Dependencies[q.Target] = q.Name
		return nil
	}
	return bad
}
func (s *State) allowedStatus(id, status string) bool {
	for _, w := range s.Work {
		if w.ID == s.Dependencies[id] && w.Status != "Done" && (status == "Done" || status == "In progress") {
			return false
		}
		if s.Dependencies[w.ID] == id && status != "Done" && (w.Status == "Done" || w.Status == "In progress") {
			return false
		}
	}
	return true
}
