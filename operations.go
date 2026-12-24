package main

import (
	"crypto/rand"
	"strings"
	"time"
)

type Line struct {
	Description string
	Qty, Rate   int64
}
type Quote struct {
	ID, DealID, Client, Project, Contact, Expires, Terms, Created, Status, Evidence string
	Revision                                                                        int
	Lines                                                                           []Line
	Total                                                                           int64
}
type Work struct{ ID, DealID, Title, Kind, Priority, Due, Status, Author, Created, Resolution string }
type TimeEntry struct {
	ID, Status, Reviewer, WorkID, Employee, Date, Notes string
	Minutes                                             int
}
type Operations struct {
	Quotes []Quote
	Work   []Work
	Hours  []TimeEntry
}

func owned(d Deal, me string) bool { return d.Owner == me }
func (s *State) operationsView(me string) Operations {
	var o Operations
	p := s.Roles[s.Users[me].Role]
	sales := map[string]bool{}
	delivery := map[string]bool{}
	visible := map[string]bool{}
	for _, d := range s.Deals {
		sales[d.ID] = has(p, "Sales") && owned(d, me)
		delivery[d.ID] = has(p, "Delivery") && d.Stage == "Won"
	}
	for _, q := range s.Quotes {
		if sales[q.DealID] {
			o.Quotes = append(o.Quotes, q)
		}
	}
	for _, x := range s.Work {
		if x.Kind == "Follow-up" && sales[x.DealID] || x.Kind != "Follow-up" && delivery[x.DealID] {
			o.Work = append(o.Work, x)
			visible[x.ID] = true
		}
	}
	for _, h := range s.Hours {
		if visible[h.WorkID] {
			o.Hours = append(o.Hours, h)
		}
	}
	return o
}
func (s *State) handoff(d Deal, now string) {
	s.Changes = append(s.Changes, Change{d.ID, now, d.Progress})
	for i, x := range s.Work {
		if x.DealID == d.ID && x.Kind == "Follow-up" {
			s.Work[i].Status = "Done"
		}
	}
	for i, x := range s.Quotes {
		if x.DealID == d.ID && x.Status == "Open" {
			s.Quotes[i].Status = "Superseded"
		}
	}
	t, _ := time.Parse(time.DateOnly, istDay(now))
	s.Work = append(s.Work, Work{ID: rand.Text(), DealID: d.ID, Title: "Confirm scope and schedule kickoff", Kind: "Milestone", Priority: "High", Due: t.AddDate(0, 0, 1).Format(time.DateOnly), Status: "Open", Author: d.Owner, Created: now})
	s.trigger(d, "Deal won", now)
}
func (s *State) operation(q Request, me, now string) error {
	day := istDay(now)
	p := s.Roles[s.Users[me].Role]
	if q.Action == "hours" || q.Action == "status" {
		for _, x := range s.operationsView(me).Work {
			if x.ID != q.Target {
				continue
			}
			if q.Action == "hours" {
				h := q.Entry
				if !validDate(h.Date) || h.Date > day || h.Minutes <= 0 || h.Minutes > 1440 || strings.TrimSpace(h.Notes) == "" {
					return bad
				}
				total := h.Minutes
				for _, y := range s.Hours {
					if y.Date == h.Date && y.Employee == me {
						total += y.Minutes
					}
				}
				if total > 1440 {
					return bad
				}
				h.ID = rand.Text()
				h.Employee = me
				h.Reviewer = ""
				h.WorkID = x.ID
				h.Status = "Pending"
				s.Hours = append(s.Hours, h)
				return nil
			}
			if !has([]string{"Open", "In progress", "Blocked", "Done"}, q.Name) || x.Kind == "Ticket" && q.Name == "Done" && strings.TrimSpace(q.Item.Resolution) == "" {
				return bad
			}
			for i, w := range s.Work {
				if w.ID == x.ID {
					if !s.allowedStatus(x.ID, q.Name) {
						return bad
					}
					s.Work[i].Status = q.Name
					s.Work[i].Resolution = q.Item.Resolution
					return nil
				}
			}
		}
		return bad
	}
	for i, d := range s.Deals {
		if d.ID != q.Target {
			continue
		}
		sales := owned(d, me) && has(p, "Sales") && d.Stage != "Won" && d.Stage != "Lost"
		if q.Action == "work" {
			w := q.Item
			if w.Kind == "Follow-up" {
				if !sales {
					return bad
				}
			} else if !has(p, "Delivery") || d.Stage != "Won" || !has([]string{"Task", "Milestone", "Ticket"}, w.Kind) {
				return bad
			}
			if !validDate(w.Due) || strings.TrimSpace(w.Title) == "" || !has([]string{"Normal", "High", "Urgent"}, w.Priority) {
				return bad
			}
			w.Author = me
			w.ID = rand.Text()
			w.DealID = d.ID
			w.Created = now
			w.Resolution = ""
			w.Status = "Open"
			s.Work = append(s.Work, w)
			return nil
		}
		if !sales {
			return bad
		}
		a := q.Quote
		if q.Action == "quote" {
			if !validDate(a.Expires) || a.Expires < day || len(a.Lines) == 0 {
				return bad
			}
			a.Total = 0
			for _, l := range a.Lines {
				if strings.TrimSpace(l.Description) == "" || l.Qty <= 0 || l.Rate <= 0 || l.Qty > (100000000000000-a.Total)/l.Rate {
					return bad
				}
				a.Total += l.Qty * l.Rate
			}
			a.ID = rand.Text()
			a.DealID = d.ID
			a.Client = d.Client
			a.Project = d.Project
			a.Contact = d.Contact
			a.Evidence = ""
			a.Created = now
			a.Status = "Open"
			a.Revision = 1
			for j, x := range s.Quotes {
				if x.DealID == d.ID {
					a.Revision++
					if x.Status == "Open" {
						s.Quotes[j].Status = "Superseded"
					}
				}
			}
			s.Quotes = append(s.Quotes, a)
			s.Deals[i].Value = a.Total
			s.Deals[i].Stage = "Proposal"
			s.trigger(s.Deals[i], "Quote saved", now)
			return nil
		}
		for j, x := range s.Quotes {
			if x.ID == a.ID && x.DealID == d.ID && x.Status == "Open" {
				if q.Action == "decline" {
					s.Quotes[j].Status = "Declined"
					return nil
				}
				if x.Expires < day || strings.TrimSpace(a.Evidence) == "" || strings.TrimSpace(d.Contact) == "" || d.Client != x.Client || d.Project != x.Project {
					return bad
				}
				s.Quotes[j].Status = "Accepted"
				s.Quotes[j].Evidence = a.Evidence
				s.Deals[i].Stage = "Won"
				s.Deals[i].Value = x.Total
				s.handoff(s.Deals[i], now)
				return nil
			}
		}
	}
	return bad
}
func (s *State) owned(d Deal, me string) bool {
	return owned(d, me) && has(s.Roles[s.Users[me].Role], "Sales")
}
