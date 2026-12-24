package main

import (
	"crypto/rand"
	"errors"
	"sort"
	"strings"
	"time"
	_ "time/tzdata"
)

type Duty struct {
	ID, Series, Employee, Start, End, Zone, Location, Status, OfferedTo, RequestedBy, Reviewer string
	Break, Count                                                                               int
	Repeat                                                                                     string
}
type ShiftReport struct {
	Duty
	Planned, Worked, Late, Extra int
}

const localMinute = "2006-01-02T15:04"

func wall(value string, z *time.Location) (time.Time, error) {
	t, e := time.ParseInLocation(localMinute, value, z)
	if e != nil || t.Format(localMinute) != value {
		return t, errors.New("Invalid or skipped local time")
	}
	for _, m := range []int{-120, -60, -30, 30, 60, 120} {
		if t.Add(time.Duration(m)*time.Minute).Format(localMinute) == value {
			return t, errors.New("Ambiguous local time at daylight saving transition")
		}
	}
	return t, nil
}
func interval(x Duty) (time.Time, time.Time) {
	a, _ := time.Parse(time.RFC3339, x.Start)
	b, _ := time.Parse(time.RFC3339, x.End)
	return a, b
}
func (s *State) checkDuty(x Duty) error {
	u, ok := s.Users[x.Employee]
	if !ok || u.Disabled || s.Portals[x.Employee] != "" {
		return bad
	}
	a, b := interval(x)
	first, last := istDay(x.Start), istDay(b.Add(-time.Second).Format(time.RFC3339))
	if !b.After(a) || b.Sub(a) > 24*time.Hour || x.Break < 0 || x.Break >= int(b.Sub(a).Minutes()) || s.lockedPay(x.Employee, first[:7]) || s.lockedPay(x.Employee, last[:7]) {
		return errors.New("Check duration, break and payroll lock")
	}
	for _, d := range s.Duties {
		if d.Employee == x.Employee && d.Status != "Cancelled" && d.ID != x.ID {
			c, e := interval(d)
			if a.Before(e) && c.Before(b) {
				return errors.New("Shift overlaps the roster")
			}
		}
	}
	for _, l := range s.Leaves {
		if l.Employee == x.Employee && l.Status == "Approved" && l.Start <= last && l.End >= first {
			return errors.New("Shift overlaps approved leave")
		}
	}
	return nil
}
func (s *State) dutyAction(q Request, me, now string) error {
	hr := has(s.Roles[s.Users[me].Role], "People")
	if q.Action == "roster" {
		d := q.Duty
		if !hr || d.Count < 1 || d.Count > 90 || !has([]string{"Once", "Daily", "Weekdays", "Weekly"}, d.Repeat) || d.Repeat == "Once" && d.Count != 1 || strings.TrimSpace(d.Location) == "" || d.Zone == "" || d.Zone == "Local" {
			return bad
		}
		z, e := time.LoadLocation(d.Zone)
		if e != nil {
			return errors.New("Use an IANA time zone")
		}
		a, e := time.Parse(localMinute, d.Start)
		if e != nil {
			return bad
		}
		b, e := time.Parse(localMinute, d.End)
		if e != nil {
			return bad
		}
		series := rand.Text()
		trial := *s
		trial.Duties = append([]Duty{}, s.Duties...)
		step := 1
		if d.Repeat == "Weekly" {
			step = 7
		}
		for n, i := 0, 0; n < d.Count; i += step {
			start := a.AddDate(0, 0, i)
			if d.Repeat == "Weekdays" && (start.Weekday() == 0 || start.Weekday() == 6) {
				continue
			}
			from, e := wall(start.Format(localMinute), z)
			if e != nil {
				return e
			}
			to, e := wall(b.AddDate(0, 0, i).Format(localMinute), z)
			if e != nil {
				return e
			}
			x := Duty{ID: rand.Text(), Series: series, Employee: d.Employee, Start: from.Format(time.RFC3339), End: to.Format(time.RFC3339), Zone: d.Zone, Location: d.Location, Break: d.Break, Status: "Published", Repeat: d.Repeat}
			if e := trial.checkDuty(x); e != nil {
				return e
			}
			trial.Duties = append(trial.Duties, x)
			n++
		}
		s.Duties = trial.Duties
		return nil
	}
	for i, d := range s.Duties {
		if d.ID != q.Target || d.Status == "Cancelled" {
			continue
		}
		a, b := interval(d)
		t, _ := time.Parse(time.RFC3339, now)
		if s.lockedPay(d.Employee, istDay(d.Start)[:7]) || s.lockedPay(d.Employee, istDay(b.Add(-time.Second).Format(time.RFC3339))[:7]) {
			return bad
		}
		switch q.Action {
		case "cancelDuty":
			if !hr || !t.Before(b) {
				return bad
			}
			d.Status = "Cancelled"
			d.Reviewer = me
		case "offerDuty":
			if me != d.Employee || q.Email == me || d.Status != "Published" || !t.Before(a) {
				return bad
			}
			test := d
			test.Employee = q.Email
			if e := s.checkDuty(test); e != nil {
				return bad
			}
			d.RequestedBy = me
			d.OfferedTo = q.Email
			d.Status = "Offered"
		case "acceptDuty":
			if d.OfferedTo != me || d.Status != "Offered" || !t.Before(a) {
				return bad
			}
			d.Status = "Awaiting review"
		case "declineDuty":
			if !has([]string{"Offered", "Awaiting review"}, d.Status) || !(hr || d.Employee == me || d.OfferedTo == me) {
				return bad
			}
			d.Status = "Published"
			d.OfferedTo = ""
			d.RequestedBy = ""
		case "reviewDuty":
			if !hr || d.Status != "Awaiting review" || me == d.Employee || me == d.OfferedTo || !t.Before(a) {
				return bad
			}
			d.Employee = d.OfferedTo
			d.OfferedTo = ""
			d.Status = "Published"
			d.Reviewer = me
			if e := s.checkDuty(d); e != nil {
				return e
			}
		default:
			return bad
		}
		s.Duties[i] = d
		return nil
	}
	return bad
}
func (s *State) rosterView(v map[string]any, me string) {
	hr := has(s.Roles[s.Users[me].Role], "People")
	var rows []ShiftReport
	for _, d := range s.Duties {
		if !hr && d.Employee != me && d.OfferedTo != me {
			continue
		}
		a, b := interval(d)
		r := ShiftReport{Duty: d, Planned: int(b.Sub(a).Minutes()) - d.Break}
		if d.Status != "Cancelled" && (hr || me == d.Employee) {
			first := b
			for _, x := range s.Shifts {
				if x.Employee != d.Employee {
					continue
				}
				start, _ := time.Parse(time.RFC3339, x.Start)
				end, _ := time.Parse(time.RFC3339, x.End)
				if x.End == "" {
					end = time.Now()
				}
				if start.Before(a) {
					start = a
				}
				if end.After(b) {
					end = b
				}
				if start.Before(end) {
					r.Worked += int(end.Sub(start).Minutes())
					if start.Before(first) {
						first = start
					}
				}
			}
			if first.Before(b) {
				r.Late = int(first.Sub(a).Minutes())
			}
			r.Extra = max(0, r.Worked-r.Planned)
		}
		rows = append(rows, r)
	}
	sort.Slice(rows, func(i, j int) bool {
		a, _ := interval(rows[i].Duty)
		b, _ := interval(rows[j].Duty)
		return a.Before(b)
	})
	v["roster"] = rows
}
