package main

import (
	"crypto/rand"
	"errors"
	"golang.org/x/crypto/bcrypt"
	"sort"
	"strings"
	"time"
)

type Personnel struct {
	Records    []Record
	Vacancies  []Vacancy
	Scores     []Score
	PayHistory []PayRun
}
type Vacancy struct {
	ID, Position, Team, Status string
	Seats                      int
}
type Score struct {
	Candidate, Interviewer, Notes, Date string
	Rating                              int
}
type Record struct {
	ID, Kind, Title, Body, Author, Employee, Date, Due, Status, Response, Reviewer string
	Acknowledged                                                                   []string
	Answers                                                                        map[string]string
}

func attendance(shifts []Shift, employee, month string) int64 {
	loc := time.FixedZone("IST", 19800)
	start, _ := time.ParseInLocation("2006-01", month, loc)
	end := start.AddDate(0, 1, 0)
	var total time.Duration
	for _, x := range shifts {
		if x.Employee != employee || x.End == "" {
			continue
		}
		a, e := time.Parse(time.RFC3339, x.Start)
		b, f := time.Parse(time.RFC3339, x.End)
		if e != nil || f != nil {
			continue
		}
		if a.Before(start) {
			a = start
		}
		if b.After(end) {
			b = end
		}
		if b.After(a) {
			total += b.Sub(a)
		}
	}
	return int64(total.Minutes())
}
func (s *State) extendedView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	hr, fin := has(p, "People"), has(p, "Finance")
	var records []Record
	for _, r := range s.Records {
		if hr || r.Employee == "*" || r.Employee == me || r.Author == me {
			if !hr {
				if has(r.Acknowledged, me) {
					r.Acknowledged = []string{me}
				} else {
					r.Acknowledged = nil
				}
				r.Answers = map[string]string{me: r.Answers[me]}
			}
			records = append(records, r)
		}
	}
	v["records"] = records
	if hr || fin || has(p, "Payroll") {
		var staff []string
		for email, u := range s.Users {
			if s.Portals[email] == "" && !u.Disabled {
				staff = append(staff, email)
			}
		}
		sort.Strings(staff)
		v["staff"] = staff
	}
	if hr {
		v["vacancies"] = s.Vacancies
		v["scores"] = s.Scores
	}
	var slips []PayRun
	for _, r := range s.Payroll {
		if r.Employee == me && has([]string{"Approved", "Settled"}, r.Status) {
			slips = append(slips, r)
		}
	}
	v["slips"] = slips
	if has(p, "Payroll") {
		v["payHistory"] = s.PayHistory
	}
	var assigned []map[string]string
	for _, a := range s.Assets {
		if a.Employee == me {
			assigned = append(assigned, map[string]string{"Name": a.Name, "Code": a.Code})
		}
	}
	v["assigned"] = assigned
	if fin {
		v["finance"] = s.Finance
		v["chart"] = s.chart()
		v["taxProfile"] = s.TaxProfile
	}
}
func (s *State) peopleAction(q Request, me, now string) error {
	p := s.Roles[s.Users[me].Role]
	hr := has(p, "People")
	bad := errors.New("Check access, fields and workflow status")
	switch q.Action {
	case "payReview":
		if !has(p, "Payroll") {
			return bad
		}
		for i := range s.Payroll {
			r := &s.Payroll[i]
			if r.ID != q.Target || r.Employee == me {
				continue
			}
			net := r.Base + r.Bonus - r.Deductions - r.TDS
			switch {
			case r.Status == "Draft" && r.PreparedBy != me && q.Name == "Approved":
				var minutes int64
				for _, h := range s.Hours {
					if h.Employee == r.Employee && h.Status == "Approved" && strings.HasPrefix(h.Date, r.Month+"-") {
						minutes += int64(h.Minutes)
					}
				}
				paid, unpaid, pending := s.leaveInputs(r.Employee, r.Month)
				if pending || paid != r.PaidDays || unpaid != r.UnpaidDays {
					return errors.New("Resolve requests and refresh leave inputs before approval")
				}
				if r.Attendance != attendance(s.Shifts, r.Employee, r.Month) || minutes != r.Minutes {
					return errors.New("Attendance or time entries changed. Refresh the pay draft before approval")
				}
				if r.Rules.Country == "" {
					return errors.New("Review work location and coverage before approving")
				}
				if r.Month <= s.Closed || r.Month > istDay(now)[:7] {
					return bad
				}
				r.Approver = me
				r.Status = "Approved"
				r.ApprovedOn = istDay(now)
				s.post(now, r.ID, "Salary expense", "Salary payable", net)
				if r.Foreign != nil {
					s.foreignJournal(*r, now)
				} else {
					s.postContributions(now, *r)
				}
				s.post(now, r.ID, "Salary expense", "Salary TDS payable", r.TDS)
			case r.Status == "Approved" && q.Name == "Settled" && strings.TrimSpace(q.End) != "":
				for _, x := range s.Payroll {
					if clean(x.Reference) == clean(q.End) {
						return errors.New("Settlement reference already used")
					}
				}
				r.Status = "Settled"
				r.Reference = q.End
				r.SettledOn = istDay(now)
				s.post(now, r.ID, "Salary payable", "Cash", net)
			default:
				return bad
			}
			s.PayHistory = append(s.PayHistory, *r)
			return nil
		}
	case "vacancy":
		v := q.Vacancy
		if !hr || v.Seats < 1 || v.Seats > 1000 || strings.TrimSpace(v.Team) == "" || strings.TrimSpace(v.Position) == "" {
			return bad
		}
		v.ID = rand.Text()
		v.Status = "Open"
		s.Vacancies = append(s.Vacancies, v)
		return nil
	case "score", "offer", "hire":
		if !hr {
			return bad
		}
		for i := range s.Candidates {
			c := &s.Candidates[i]
			if c.ID != q.Target || c.Stage == "Hired" {
				continue
			}
			switch q.Action {
			case "score":
				if q.Amount < 1 || q.Amount > 5 || strings.TrimSpace(q.Name) == "" {
					return bad
				}
				s.Scores = append(s.Scores, Score{c.ID, me, q.Name, istDay(now), int(q.Amount)})
				c.Stage = "Interview"
			case "offer":
				if strings.TrimSpace(q.Name) == "" || !validDate(q.Start) {
					return bad
				}
				c.Offer = q.Name
				c.JoinDate = q.Start
				c.Stage = "Offer"
			case "hire":
				email := strings.ToLower(strings.TrimSpace(c.Email))
				if _, exists := s.Users[email]; exists || !has(p, "Admin") || c.Stage != "Offer" || c.Offer == "" || len(q.Password) < 12 || len(q.Password) > 72 || strings.TrimSpace(q.Team) == "" {
					return bad
				}
				h, e := bcrypt.GenerateFromPassword([]byte(q.Password), 12)
				if e != nil {
					return bad
				}
				s.Users[email] = Account{User{c.Name, q.Team, "Employee", false}, string(h)}
				s.Events = append(s.Events, WorkforceEvent{email, istDay(now), true})
				c.Stage = "Hired"
				for j := range s.Vacancies {
					v := &s.Vacancies[j]
					if v.Status == "Open" && v.Position == c.Position && v.Team == q.Team {
						v.Seats--
						if v.Seats == 0 {
							v.Status = "Filled"
						}
						break
					}
				}
			}
			return nil
		}
	case "record":
		r := q.Record
		if strings.TrimSpace(r.Title) == "" || strings.TrimSpace(r.Body) == "" || r.Due != "" && !validDate(r.Due) {
			return bad
		}
		r.Status = "Active"
		switch r.Kind {
		case "Policy", "Knowledge", "Survey":
			if !hr {
				return bad
			}
			r.Employee = "*"
		case "Travel", "HR request":
			r.Employee = me
			r.Status = "Pending"
		case "Goal", "Skill", "Certification", "Training", "Review", "Feedback", "Recognition":
			if !hr {
				if has([]string{"Review", "Feedback", "Recognition"}, r.Kind) {
					return bad
				}
				r.Employee = me
			}
			u, ok := s.Users[r.Employee]
			if !ok || u.Disabled || s.Portals[r.Employee] != "" {
				return bad
			}
		default:
			return bad
		}
		r.ID = rand.Text()
		r.Author = me
		r.Date = istDay(now)
		r.Response = ""
		r.Reviewer = ""
		r.Answers = nil
		r.Acknowledged = nil
		s.Records = append(s.Records, r)
		return nil
	case "respond":
		for i := range s.Records {
			r := &s.Records[i]
			if r.ID != q.Target {
				continue
			}
			switch {
			case r.Kind == "Policy" && q.Name == "Acknowledge" && !has(r.Acknowledged, me):
				r.Acknowledged = append(r.Acknowledged, me)
			case r.Kind == "Survey" && strings.TrimSpace(q.Name) != "":
				if r.Answers == nil {
					r.Answers = map[string]string{}
				}
				r.Answers[me] = q.Name
			case r.Status == "Pending" && hr && r.Employee != me && has([]string{"Approved", "Rejected"}, q.Name):
				r.Status = q.Name
				r.Response = q.End
				r.Reviewer = me
			case has([]string{"Goal", "Training"}, r.Kind) && (r.Employee == me || hr) && q.Name == "Completed" && r.Status == "Active":
				r.Status = q.Name
			default:
				return bad
			}
			return nil
		}
	}
	return bad
}
