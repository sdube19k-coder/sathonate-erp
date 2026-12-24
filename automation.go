package main

import (
	"crypto/rand"
	"log"
	"strings"
	"time"
)

type Execution struct {
	ID, DealID, Event, Created, RunOn, Executed, Status, Owner, WorkID string
	Rule                                                               Rule
	Read                                                               bool
}

func (s *State) trigger(d Deal, event, now string) {
	for _, r := range s.Rules {
		if r.Disabled || r.Trigger != event {
			continue
		}
		t, _ := time.Parse(time.DateOnly, istDay(now))
		x := Execution{ID: rand.Text(), DealID: d.ID, Event: event, Created: now, Rule: r, Owner: d.Owner, RunOn: t.AddDate(0, 0, r.Delay).Format(time.DateOnly), Status: "Scheduled"}
		if !matchesRule(r, d) {
			x.Status = "Filtered"
		}
		s.Executions = append(s.Executions, x)
		if r.Delay == 0 && x.Status == "Scheduled" {
			s.execute(len(s.Executions)-1, now)
		}
	}
}
func matchesRule(r Rule, d Deal) bool {
	return (r.Source == "" || clean(r.Source) == clean(d.Source)) && d.Value >= r.Minimum && (r.Stage == "" || r.Stage == d.Stage)
}
func (s *State) execute(i int, now string) {
	x := &s.Executions[i]
	r := x.Rule
	x.Status = "Unavailable"
	x.Executed = now
	for j, d := range s.Deals {
		if d.ID != x.DealID {
			continue
		}
		if !matchesRule(r, d) || d.Stage == "Lost" || (r.Trigger == "Close date reached" && (d.CloseDate != x.Event || d.Stage == "Won")) {
			x.Status = "Filtered"
			return
		}
		x.Owner = d.Owner
		if u, ok := s.Users[d.Owner]; !ok || u.Disabled || !has(s.Roles[u.Role], "Sales") {
			return
		}
		title := strings.NewReplacer("{client}", d.Client, "{project}", d.Project).Replace(r.Title)
		switch r.Action {
		case "Update next action":
			s.Deals[j].Next = title
		case "Notify owner":
		default:
			kind := "Follow-up"
			if d.Stage == "Won" {
				kind = "Task"
			}
			t, _ := time.Parse(time.DateOnly, istDay(now))
			x.WorkID = rand.Text()
			s.Work = append(s.Work, Work{ID: x.WorkID, DealID: d.ID, Title: title, Kind: kind, Priority: r.Priority, Due: t.AddDate(0, 0, r.Days).Format(time.DateOnly), Author: d.Owner, Created: now, Status: "Open"})
		}
		x.Status = "Completed"
		return
	}
}
func (s *State) runScheduled(now string) bool {
	day := istDay(now)
	changed := false
	for _, d := range s.Deals {
		if d.CloseDate == "" || d.CloseDate > day || has([]string{"Won", "Lost"}, d.Stage) {
			continue
		}
		for _, r := range s.Rules {
			if r.Disabled || r.Trigger != "Close date reached" {
				continue
			}
			seen := false
			for _, x := range s.Executions {
				if x.Rule.ID == r.ID && x.DealID == d.ID && x.Event == d.CloseDate {
					seen = true
					break
				}
			}
			if seen {
				continue
			}
			t, _ := time.Parse(time.DateOnly, d.CloseDate)
			s.Executions = append(s.Executions, Execution{ID: rand.Text(), DealID: d.ID, Event: d.CloseDate, Created: now, Rule: r, Owner: d.Owner, RunOn: t.AddDate(0, 0, r.Delay).Format(time.DateOnly), Status: "Scheduled"})
			changed = true
		}
	}
	for i, x := range s.Executions {
		if x.Status == "Scheduled" && x.RunOn <= day {
			s.execute(i, now)
			changed = true
		}
	}
	return changed
}
func (a *App) tick(now time.Time) error {
	a.Lock()
	defer a.Unlock()
	tx, e := a.db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	s, e := load(tx)
	if e != nil {
		return e
	}
	stamp := now.Format(time.RFC3339)
	if !s.runScheduled(stamp) {
		return nil
	}
	s.Version++
	s.History = append(s.History, Event{stamp, "system", "scheduled rules", ""})
	return persist(tx, s)
}
func (a *App) schedule() {
	for {
		if e := a.tick(time.Now()); e != nil {
			log.Println("Scheduled rules could not be processed")
		}
		time.Sleep(time.Minute)
	}
}
func (s *State) manageExecution(q Request, me, now string) error {
	admin := has(s.Roles[s.Users[me].Role], "Admin")
	if q.Action == "processScheduled" && admin {
		s.runScheduled(now)
		return nil
	}
	for i, x := range s.Executions {
		if x.ID != q.Target {
			continue
		}
		if q.Action == "readNotice" && x.Owner == me && x.Status == "Completed" {
			s.Executions[i].Read = true
			return nil
		}
		if !admin {
			return bad
		}
		if q.Action == "retryRule" && x.Status == "Unavailable" {
			s.execute(i, now)
			return nil
		}
		if q.Action == "cancelRule" && x.Status == "Scheduled" {
			s.Executions[i].Status = "Cancelled"
			return nil
		}
	}
	return bad
}
func (s *State) automationView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	if has(p, "Admin") {
		v["executions"] = s.Executions
	}
	if !has(p, "Sales") {
		return
	}
	var inbox []map[string]string
	owned := map[string]Deal{}
	for _, d := range s.Deals {
		if d.Owner == me {
			owned[d.ID] = d
		}
	}
	for _, x := range s.Executions {
		d, ok := owned[x.DealID]
		if ok && x.Owner == me && !x.Read && x.Status == "Completed" && x.Rule.Action == "Notify owner" {
			inbox = append(inbox, map[string]string{"ID": x.ID, "Text": strings.NewReplacer("{client}", d.Client, "{project}", d.Project).Replace(x.Rule.Title), "Date": x.Executed})
		}
	}
	v["inbox"] = inbox
}
