package main

import (
	"errors"
	"sort"
	"strings"
	"time"
)

type LeavePlan struct {
	Start                   string
	Monthly, Opening, Carry int
	Weekdays                bool
	Holidays                []string
}
type Balance struct {
	Employee                                   string
	Plan                                       LeavePlan
	Earned, Opening, Used, Reserved, Available int
}

func (s *State) balance(emp, month string) Balance {
	p := s.Plans[emp]
	b := Balance{Employee: emp, Plan: p}
	if p.Start == "" || month < p.Start {
		return b
	}
	b.Opening = p.Opening
	used := map[string]int{}
	reserved := map[string]int{}
	for _, x := range s.Leaves {
		if x.Employee == emp && x.Kind == "Paid" {
			if x.Status == "Approved" {
				used[x.Start[:7]] += x.Days
			} else if x.Status == "Pending" {
				reserved[x.Start[:7]] += x.Days
			}
		}
	}
	for m := p.Start; m <= month; m = nextMonth(m) {
		if m != p.Start && m[5:] == "01" {
			b.Opening = min(b.Available, p.Carry)
			b.Used = 0
			b.Reserved = 0
			b.Earned = 0
		}
		b.Earned += p.Monthly
		b.Used += used[m]
		b.Reserved += reserved[m]
		b.Available = b.Opening + b.Earned - b.Used - b.Reserved
		if b.Available < 0 || m == month {
			break
		}
	}
	return b
}
func (s *State) leaveView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	var staff []string
	var balances []Balance
	for k, u := range s.Users {
		if s.Portals[k] != "" || u.Disabled {
			continue
		}
		if k == me || has(p, "People") {
			staff = append(staff, k)
		}
	}
	sort.Strings(staff)
	for _, k := range staff {
		balances = append(balances, s.balance(k, istDay(time.Now().Format(time.RFC3339))[:7]))
	}
	v["leaveStaff"] = staff
	v["balances"] = balances
}
func (s *State) planLeave(q Request, me, now string) error {
	u, ok := s.Users[q.Email]
	p := q.Plan
	if !has(s.Roles[s.Users[me].Role], "People") || !ok || u.Disabled || s.Portals[q.Email] != "" || !monthOK(p.Start) || p.Start < "2000-01" || p.Start > istDay(now)[:7] || p.Monthly < 0 || p.Monthly > 31 || p.Opening < 0 || p.Opening > 366 || p.Carry < 0 || p.Carry > 366 {
		return bad
	}
	for _, h := range p.Holidays {
		if !validDate(h) {
			return errors.New("Use YYYY-MM-DD for each holiday")
		}
	}
	for _, x := range s.Leaves {
		if x.Employee == q.Email && x.Kind != "" && x.Status != "Rejected" {
			return errors.New("An active leave record locks this plan")
		}
	}
	if s.Plans == nil {
		s.Plans = map[string]LeavePlan{}
	}
	s.Plans[q.Email] = p
	return nil
}
func (s *State) lockedPay(emp, month string) bool {
	if month <= s.Closed {
		return true
	}
	for _, r := range s.Payroll {
		if r.Employee == emp && r.Month == month && r.Status != "Draft" {
			return true
		}
	}
	return false
}
func (s *State) requestLeave(q Request, me, now string) error {
	x := Leave{Employee: me, Start: q.Start, End: q.End, Status: "Pending"}
	p, ok := s.Plans[me]
	if !ok {
		if q.Name != "" {
			return bad
		}
		s.Leaves = append(s.Leaves, x)
		return nil
	}
	m := x.Start[:7]
	if !has([]string{"Paid", "Unpaid"}, q.Name) || x.End[:7] != m || m < p.Start || m > nextMonth(istDay(now)[:7]) || s.lockedPay(me, m) {
		return errors.New("Select a single open month within your plan, through next month")
	}
	x.Kind = q.Name
	for d := x.Start; d <= x.End; {
		t, _ := time.Parse(time.DateOnly, d)
		if (!p.Weekdays || t.Weekday() != time.Sunday && t.Weekday() != time.Saturday) && !has(p.Holidays, d) {
			x.Days++
		}
		d = t.AddDate(0, 0, 1).Format(time.DateOnly)
	}
	if x.Days == 0 {
		return errors.New("No working days selected")
	}
	s.Leaves = append(s.Leaves, x)
	if x.Kind == "Paid" && s.balance(me, nextMonth(istDay(now)[:7])).Available < 0 {
		s.Leaves = s.Leaves[:len(s.Leaves)-1]
		return errors.New("Insufficient accrued leave after reservations")
	}
	return nil
}
func (s *State) leaveInputs(emp, m string) (paid, unpaid int, pending bool) {
	for _, x := range s.Leaves {
		if x.Employee != emp || x.Kind == "" || !strings.HasPrefix(x.Start, m) {
			continue
		}
		if x.Status == "Pending" {
			pending = true
		}
		if x.Status == "Approved" {
			if x.Kind == "Paid" {
				paid += x.Days
			} else {
				unpaid += x.Days
			}
		}
	}
	for _, c := range s.Corrections {
		if c.Employee == emp && c.Status == "Pending" && c.Start[:7] <= m && c.End[:7] >= m {
			pending = true
		}
	}
	return
}
func (s *State) prorate(r *PayRun) error {
	r.PaidDays, r.UnpaidDays, _ = s.leaveInputs(r.Employee, r.Month)
	r.ContractBase = r.Base
	r.Loss = 0
	if r.UnpaidDays == 0 {
		r.Divisor = 0
		return nil
	}
	if r.Divisor <= r.UnpaidDays || r.Divisor > 31 {
		return errors.New("Review payable days and enter the full month's divisor above unpaid days")
	}
	r.Loss = (r.Base*int64(r.UnpaidDays) + int64(r.Divisor)/2) / int64(r.Divisor)
	r.Base -= r.Loss
	return nil
}
func (s *State) rollPayroll(q Request, me, now string) error {
	if !has(s.Roles[s.Users[me].Role], "Payroll") || !monthOK(q.Start) || nextMonth(q.Start) > nextMonth(istDay(now)[:7]) {
		return bad
	}
	count := 0
	for _, x := range s.Payroll {
		if x.Foreign != nil || x.Month != q.Start || x.Status == "Draft" || s.Users[x.Employee].Disabled {
			continue
		}
		m := nextMonth(x.Month)
		exists := false
		for _, r := range s.Payroll {
			if r.Employee == x.Employee && r.Month == m {
				exists = true
			}
		}
		if exists {
			continue
		}
		base := x.ContractBase
		if base == 0 {
			base = x.Base
		}
		r := PayRun{Month: m, Base: base, Employee: x.Employee, Divisor: q.Plan.Monthly}
		if e := s.businessAction(Request{Action: "payroll", PayRun: r}, me, now); e != nil {
			return e
		}
		count++
	}
	if count == 0 {
		return errors.New("No eligible employees without a draft for the next month")
	}
	return nil
}
