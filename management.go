package main

import "strings"

type WorkforceEvent struct {
	Employee, Date string
	Active         bool
}
type MonthReport struct {
	Month                                            string
	Opening, Closing, Retained, Attendance, Approved int64
}
type ProjectReport struct {
	Client, Project                    string
	Value, Revenue, Collected, Minutes int64
}
type Management struct{ Events []WorkforceEvent }

func (s *State) managementView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	if !has(p, "Management") {
		return
	}
	var projects []ProjectReport
	weights := map[string]int64{"Lead": 10, "Qualified": 30, "Proposal": 60, "Negotiation": 80}
	forecast := map[string]int64{}
	allocated := map[string]string{}
	minutes := map[string]int64{}
	for _, w := range s.Work {
		allocated[w.ID] = w.DealID
	}
	for _, h := range s.Hours {
		if h.Status == "Approved" {
			minutes[allocated[h.WorkID]] += int64(h.Minutes)
		}
	}
	for _, d := range s.Deals {
		if d.Stage != "Won" {
			if weight := weights[d.Stage]; weight > 0 {
				m := "Unscheduled"
				if validDate(d.CloseDate) {
					m = d.CloseDate[:7]
				}
				forecast[m] += (d.Value*weight + 50) / 100
			}
			continue
		}
		r := ProjectReport{Client: d.Client, Project: d.Project, Value: d.Value, Minutes: minutes[d.ID]}
		for _, b := range s.Bills {
			if b.DealID == d.ID && b.Signer != "" {
				r.Revenue += b.Qty*b.Rate - b.Discount
				r.Collected += b.Paid
			}
		}
		projects = append(projects, r)
	}
	v["projects"] = projects
	v["forecast"] = forecast
	months := map[string]bool{}
	for _, h := range s.Hours {
		if validDate(h.Date) {
			months[h.Date[:7]] = true
		}
	}
	for _, e := range s.Events {
		months[e.Date[:7]] = true
	}
	for _, sh := range s.Shifts {
		if len(sh.Start) >= 10 {
			months[istDay(sh.Start)[:7]] = true
		}
		if sh.End != "" {
			months[istDay(sh.End)[:7]] = true
		}
	}
	reports := map[string]MonthReport{}
	for m := range months {
		r := MonthReport{Month: m}
		start := map[string]bool{}
		end := map[string]bool{}
		for _, e := range s.Events {
			if e.Date[:7] < m {
				start[e.Employee] = e.Active
			}
			if e.Date[:7] <= m {
				end[e.Employee] = e.Active
			}
		}
		for k := range s.Users {
			if s.Portals[k] != "" {
				continue
			}
			if start[k] {
				r.Opening++
				if end[k] {
					r.Retained++
				}
			}
			if end[k] {
				r.Closing++
			}
			r.Attendance += attendance(s.Shifts, k, m)
		}
		for _, h := range s.Hours {
			if h.Status == "Approved" && strings.HasPrefix(h.Date, m) {
				r.Approved += int64(h.Minutes)
			}
		}
		reports[m] = r
	}
	v["workforce"] = reports
}
