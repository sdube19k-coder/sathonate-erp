package main

import (
	"crypto/rand"
	"errors"
	"sort"
	"strings"
	"time"
)

type Expense struct {
	ID, Employee, Date, Category, Description, Reference, Status, Reviewer string
	Amount                                                                 int64
}
type Posting struct {
	Date, Reference, Debit, Credit string
	Amount                         int64
}
type Candidate struct {
	Offer, JoinDate                         string
	ID, Name, Email, Position, Stage, Notes string
}
type PayRun struct {
	Foreign                                    *ForeignPay
	ContractBase, Loss                         int64
	PaidDays, UnpaidDays, Divisor              int
	Rules                                      PayRules
	TDS, Attendance                            int64
	Approver, ApprovedOn, SettledOn, Reference string
	ID, Month, Employee, Status, PreparedBy    string
	Base, Bonus, Deductions, Minutes           int64
}
type Business struct {
	Expenses   []Expense
	Journal    []Posting
	Candidates []Candidate
	Payroll    []PayRun
}

func istDay(now string) string {
	t, _ := time.Parse(time.RFC3339, now)
	return t.In(time.FixedZone("IST", 19800)).Format(time.DateOnly)
}
func (s *State) post(now, ref, dr, cr string, n int64) {
	if n > 0 {
		s.Journal = append(s.Journal, Posting{istDay(now), ref, dr, cr, n})
	}
}
func (s *State) postInvoice(b Bill) {
	tax := b.Total - (b.Qty*b.Rate - b.Discount)
	s.post(b.Signed, b.Number, "Receivables", "Service revenue", b.Total-tax)
	if b.GST.Seller.Registration == "Regular" {
		for _, x := range []struct {
			n    int64
			name string
		}{{b.GST.CGST, "CGST"}, {b.GST.SGST, "SGST"}, {b.GST.IGST, "IGST"}, {b.GST.UTGST, "UTGST"}} {
			s.post(b.Signed, b.Number, "Receivables", x.name+" payable", x.n)
		}
	} else {
		s.post(b.Signed, b.Number, "Receivables", "Tax payable", tax)
	}
}
func (s *State) businessView(v map[string]any, me string) {
	p := s.Roles[s.Users[me].Role]
	var claims []Expense
	for _, e := range s.Expenses {
		if e.Employee == me || has(p, "Finance") {
			claims = append(claims, e)
		}
	}
	v["expenses"] = claims
	if has(p, "Finance") {
		v["journal"] = s.Journal
	}
	if has(p, "People") {
		v["candidates"] = s.Candidates
	}
	if has(p, "Payroll") {
		v["payroll"] = s.Payroll
		var staff []string
		for k, u := range s.Users {
			if !u.Disabled && s.Portals[k] == "" {
				staff = append(staff, k)
			}
		}
		sort.Strings(staff)
		v["staff"] = staff
	}
}
func (s *State) businessAction(q Request, me, now string) error {
	p := s.Roles[s.Users[me].Role]
	bad := errors.New("Check values, permissions and current status")
	switch q.Action {
	case "expense":
		e := q.Expense
		if !validDate(e.Date) || e.Date > istDay(now) || !has([]string{"Travel", "Software", "Equipment", "Meals", "Other"}, e.Category) || e.Amount <= 0 || e.Amount > 1e12 || strings.TrimSpace(e.Description) == "" || strings.TrimSpace(e.Reference) == "" {
			return bad
		}
		for _, x := range s.Expenses {
			if x.Employee == me && strings.EqualFold(strings.TrimSpace(e.Reference), strings.TrimSpace(x.Reference)) && x.Status != "Rejected" {
				return errors.New("Receipt reference already submitted")
			}
		}
		e.Employee = me
		e.ID = rand.Text()
		e.Status = "Pending"
		e.Reviewer = ""
		s.Expenses = append(s.Expenses, e)
		return nil
	case "reviewExpense":
		if !has(p, "Finance") {
			return bad
		}
		for i := range s.Expenses {
			e := &s.Expenses[i]
			if e.ID != q.Target || e.Employee == me {
				continue
			}
			ref := e.Employee + " / " + e.Reference
			if e.Status == "Pending" && has([]string{"Approved", "Rejected"}, q.Name) {
				e.Reviewer = me
				e.Status = q.Name
				if e.Status == "Approved" {
					s.post(now, ref, e.Category+" expense", "Employee payable", e.Amount)
				}
				return nil
			}
			if e.Status == "Approved" && q.Name == "Reimbursed" {
				e.Status = q.Name
				s.post(now, ref, "Employee payable", "Cash", e.Amount)
				return nil
			}
		}
	case "candidate":
		c := q.Candidate
		if !has(p, "People") || strings.TrimSpace(c.Name) == "" || !strings.Contains(c.Email, "@") || strings.TrimSpace(c.Position) == "" || !has([]string{"Applied", "Screening", "Interview", "Offer", "Hired", "Declined"}, c.Stage) {
			return bad
		}
		if c.Stage == "Hired" {
			return bad
		}
		c.Offer = ""
		c.JoinDate = ""
		if c.ID == "" {
			c.ID = rand.Text()
			s.Candidates = append(s.Candidates, c)
			return nil
		}
		for i, x := range s.Candidates {
			if x.ID == c.ID {
				if x.Stage == "Hired" {
					return bad
				}
				if x.Email == c.Email && x.Position == c.Position && x.Name == c.Name && c.Stage == "Offer" {
					c.Offer = x.Offer
					c.JoinDate = x.JoinDate
				}
				s.Candidates[i] = c
				return nil
			}
		}
	case "payroll":
		r := q.PayRun
		u, ok := s.Users[r.Employee]
		if !has(p, "Payroll") || !ok || u.Disabled || s.Portals[r.Employee] != "" || !monthOK(r.Month) {
			return bad
		}
		if r.Foreign != nil {
			if err := s.international(&r, now); err != nil {
				return err
			}
		} else {
			if r.Base <= 0 || r.Base > 1e12 || r.Bonus < 0 || r.Bonus > 1e12 || r.Deductions < 0 || r.Deductions > r.Base+r.Bonus {
				return bad
			}
			if err := s.prorate(&r); err != nil {
				return err
			}
			if err := r.calculateContributions(); err != nil {
				return err
			}
		}
		if r.Month <= s.Closed || r.TDS < 0 || r.TDS > r.Base+r.Bonus-r.Deductions {
			return bad
		}
		r.Attendance = attendance(s.Shifts, r.Employee, r.Month)
		r.Approver = ""
		r.ApprovedOn = ""
		r.SettledOn = ""
		r.Reference = ""
		r.Minutes = 0
		for _, h := range s.Hours {
			if h.Employee == r.Employee && h.Status == "Approved" && strings.HasPrefix(h.Date, r.Month+"-") {
				r.Minutes += int64(h.Minutes)
			}
		}
		r.PreparedBy = me
		r.Status = "Draft"
		for i, x := range s.Payroll {
			if x.Employee == r.Employee && x.Month == r.Month {
				if (r.Foreign == nil) != (x.Foreign == nil) || r.ID != x.ID || x.Status != "Draft" {
					return errors.New("Edit the existing draft for this month")
				}
				s.PayHistory = append(s.PayHistory, r)
				s.Payroll[i] = r
				return nil
			}
		}
		if r.ID != "" {
			return bad
		}
		r.ID = rand.Text()
		s.PayHistory = append(s.PayHistory, r)
		s.Payroll = append(s.Payroll, r)
		return nil
	}
	return bad
}
