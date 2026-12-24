package main

import (
	"crypto/rand"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

type VendorBill struct {
	GSTIN                                                         string
	CGST, SGST, IGST, UTGST                                       int64
	Date                                                          string
	ID, Vendor, Reference, Center, Due, Currency, Status, Account string
	Amount, Foreign, Paid                                         int64
}
type Asset struct {
	ID, Name, Code, Employee, Center, Start, Last string
	Cost, Months, Count, Accumulated              int64
}
type Budget struct {
	Month, Center string
	Limit         int64
}
type BankMatch struct {
	Index               int
	Date, Reference, By string
	Amount              int64
}
type Finance struct {
	Accounts map[string]string
	Closed   string
	Vendors  []VendorBill
	Assets   []Asset
	Budgets  []Budget
	Matches  []BankMatch
}

var chart = map[string]string{"Foreign withholding payable": "Liability", "Foreign contributions payable": "Liability", "Commerce clearing": "Liability", "Provident fund payable": "Liability", "Pension payable": "Liability", "ESI payable": "Liability", "Professional tax payable": "Liability", "Welfare fund payable": "Liability", "Employer contributions": "Expense", "Input IGST": "Asset", "Input CGST": "Asset", "Input SGST": "Asset", "Input UTGST": "Asset", "CGST payable": "Liability", "SGST payable": "Liability", "IGST payable": "Liability", "UTGST payable": "Liability", "Salary TDS payable": "Liability",
	"Cash": "Asset", "Receivables": "Asset", "Equipment": "Asset", "Accumulated depreciation": "Asset",
	"Employee payable": "Liability", "Tax payable": "Liability", "Vendor payable": "Liability", "Salary payable": "Liability", "Deductions payable": "Liability",
	"Opening equity": "Equity", "Service revenue": "Income", "Exchange gain": "Income", "Exchange loss": "Expense", "Salary expense": "Expense", "Depreciation expense": "Expense", "Purchases": "Expense",
	"Travel expense": "Expense", "Software expense": "Expense", "Equipment expense": "Expense", "Meals expense": "Expense", "Other expense": "Expense",
}

func (s *State) chart() map[string]string {
	m := map[string]string{}
	for k, v := range chart {
		m[k] = v
	}
	for k, v := range s.Accounts {
		m[k] = v
	}
	return m
}
func monthOK(m string) bool { return len(m) == 7 && validDate(m+"-01") }
func nextMonth(m string) string {
	t, _ := time.Parse("2006-01", m)
	return t.AddDate(0, 1, 0).Format("2006-01")
}
func (s *State) matched(i int) bool {
	for _, v := range s.Matches {
		if v.Index == i {
			return true
		}
	}
	return false
}
func (s *State) financeAction(q Request, me, now string) error {
	invalid := errors.New("Check amount, reference, date and account")
	if !has(s.Roles[s.Users[me].Role], "Finance") {
		return errors.New("Finance access required")
	}
	day := istDay(now)
	month := day[:7]
	valid := func(n int64) bool { return n > 0 && n <= 1e12 }
	text := func(x string) bool { return strings.TrimSpace(x) != "" && len(x) <= 200 }
	switch q.Action {
	case "account":
		name := strings.TrimSpace(q.Name)
		if !text(name) || !has([]string{"Asset", "Liability", "Equity", "Income", "Expense"}, q.Target) {
			return invalid
		}
		for k := range s.chart() {
			if strings.EqualFold(k, name) {
				return errors.New("Account already exists")
			}
		}
		if s.Accounts == nil {
			s.Accounts = map[string]string{}
		}
		s.Accounts[name] = q.Target
		return nil
	case "journal":
		j := q.Posting
		if !text(j.Reference) || !valid(j.Amount) || !validDate(j.Date) || j.Date > day || j.Date[:7] <= s.Closed || j.Debit == j.Credit || s.chart()[j.Debit] == "" || s.chart()[j.Credit] == "" {
			return invalid
		}
		j.Reference = "Manual / " + j.Reference
		for _, p := range s.Journal {
			if p.Reference == j.Reference {
				return errors.New("Use a unique journal reference")
			}
		}
		s.Journal = append(s.Journal, j)
		return nil
	case "reverse":
		idx, err := strconv.Atoi(q.Target)
		if err != nil || idx < 0 || idx >= len(s.Journal) || !text(q.Name) {
			return invalid
		}
		j := s.Journal[idx]
		prefix := fmt.Sprintf("Reversal #%d / ", idx+1)
		if !strings.HasPrefix(j.Reference, "Manual / ") {
			return errors.New("Only manual journals can be reversed here")
		}
		for _, p := range s.Journal {
			if strings.HasPrefix(p.Reference, prefix) {
				return errors.New("Already reversed")
			}
		}
		s.post(now, prefix+q.Name, j.Credit, j.Debit, j.Amount)
		return nil
	case "budget":
		b := q.Budget
		if !monthOK(b.Month) || b.Month <= s.Closed || !text(b.Center) || !valid(b.Limit) {
			return invalid
		}
		for i, x := range s.Budgets {
			if b.Month == x.Month && strings.EqualFold(b.Center, x.Center) {
				s.Budgets[i] = b
				return nil
			}
		}
		s.Budgets = append(s.Budgets, b)
		return nil
	case "vendor":
		v := q.Vendor
		if !valid(v.Amount) || !text(v.Vendor) || !text(v.Reference) || !text(v.Center) || !validDate(v.Due) || s.chart()[v.Account] != "Expense" {
			return invalid
		}
		if v.Currency == "INR" {
			v.Foreign = v.Amount
		} else if !has([]string{"USD", "EUR", "GBP"}, v.Currency) || !valid(v.Foreign) {
			return invalid
		}
		for _, x := range s.Vendors {
			if strings.EqualFold(x.Vendor, v.Vendor) && strings.EqualFold(x.Reference, v.Reference) {
				return errors.New("Vendor invoice already recorded")
			}
		}
		v.GSTIN = strings.ToUpper(strings.TrimSpace(v.GSTIN))
		if v.GSTIN != "" && !validGSTIN(v.GSTIN) {
			return errors.New("Invalid supplier GSTIN")
		}
		for _, n := range []int64{v.CGST, v.IGST, v.SGST, v.UTGST} {
			if n < 0 || n >= v.Amount {
				return invalid
			}
		}
		credit := v.CGST + v.IGST + v.SGST + v.UTGST
		if credit > 0 && (s.TaxProfile.Registration != "Regular" || v.GSTIN == "" || v.Currency != "INR" || credit >= v.Amount || v.IGST > 0 && v.CGST > 0 || v.SGST > 0 && v.UTGST > 0 || v.CGST != v.SGST+v.UTGST) {
			return errors.New("Check input GST amounts, supplier GSTIN and registration")
		}
		v.Date = day
		v.ID = rand.Text()
		v.Status = "Open"
		v.Paid = 0
		s.Vendors = append(s.Vendors, v)
		s.post(now, v.Vendor+" / "+v.Reference, v.Account, "Vendor payable", v.Amount-credit)
		for _, a := range []struct {
			n    int64
			name string
		}{{v.CGST, "CGST"}, {v.SGST, "SGST"}, {v.IGST, "IGST"}, {v.UTGST, "UTGST"}} {
			s.post(now, v.Vendor+" / "+v.Reference, "Input "+a.name, "Vendor payable", a.n)
		}
		return nil
	case "vendorPay":
		for i := range s.Vendors {
			v := &s.Vendors[i]
			if v.ID != q.Target || v.Status != "Open" || !valid(q.Amount) {
				continue
			}
			if v.Currency == "INR" && v.Amount != q.Amount {
				return errors.New("INR payment must equal bill amount")
			}
			ref := v.Vendor + " / " + v.Reference
			n := min(v.Amount, q.Amount)
			s.post(now, ref, "Vendor payable", "Cash", n)
			s.post(now, ref, "Exchange loss", "Cash", q.Amount-n)
			s.post(now, ref, "Vendor payable", "Exchange gain", v.Amount-n)
			v.Status = "Paid"
			v.Paid = q.Amount
			return nil
		}
	case "asset":
		a := q.Asset
		if !valid(a.Cost) || a.Months < 1 || a.Months > 600 || a.Cost < a.Months || !text(a.Code) || !text(a.Name) || !text(a.Center) {
			return invalid
		}
		for _, x := range s.Assets {
			if strings.EqualFold(x.Code, a.Code) {
				return errors.New("Duplicate asset tag")
			}
		}
		a.ID = rand.Text()
		a.Start = month
		a.Employee = ""
		a.Count = 0
		a.Accumulated = 0
		a.Last = ""
		s.Assets = append(s.Assets, a)
		s.post(now, a.Code, "Equipment", "Cash", a.Cost)
		return nil
	case "assignAsset", "depreciate":
		for i := range s.Assets {
			a := &s.Assets[i]
			if a.ID != q.Target {
				continue
			}
			if q.Action == "assignAsset" {
				if q.Email != "" {
					u, ok := s.Users[q.Email]
					if !ok || u.Disabled || s.Portals[q.Email] != "" {
						return invalid
					}
				}
				a.Employee = q.Email
				return nil
			}
			m := a.Start
			if a.Last != "" {
				m = nextMonth(a.Last)
			}
			if m > month || m <= s.Closed || a.Count >= a.Months {
				return errors.New("No open installment due")
			}
			a.Count++
			amt := a.Cost*a.Count/a.Months - a.Accumulated
			a.Accumulated += amt
			a.Last = m
			s.Journal = append(s.Journal, Posting{m + "-01", a.Code, "Depreciation expense", "Accumulated depreciation", amt})
			return nil
		}
	case "match":
		b := q.Match
		if !validDate(b.Date) || b.Date > day || b.Date[:7] <= s.Closed || !text(b.Reference) || b.Index < 0 || b.Index >= len(s.Journal) || s.matched(b.Index) {
			return invalid
		}
		for _, m := range s.Matches {
			if strings.EqualFold(m.Reference, b.Reference) {
				return errors.New("Statement reference already matched")
			}
		}
		j := s.Journal[b.Index]
		amt := j.Amount
		if j.Credit == "Cash" {
			amt = -amt
		} else if j.Debit != "Cash" {
			return invalid
		}
		if amt != b.Amount {
			return errors.New("Statement amount or direction does not match")
		}
		b.By = me
		s.Matches = append(s.Matches, b)
		return nil
	case "close":
		if !monthOK(q.Start) || q.Start >= month || q.Start <= s.Closed || q.Name != "CLOSE" {
			return errors.New("Enter CLOSE for a completed, open month")
		}
		for i, j := range s.Journal {
			if j.Date[:7] <= q.Start && (j.Debit == "Cash" || j.Credit == "Cash") && !s.matched(i) {
				return errors.New("Match cash entries before closing")
			}
		}
		for _, a := range s.Assets {
			m := a.Start
			if a.Last != "" {
				m = nextMonth(a.Last)
			}
			if a.Count < a.Months && m <= q.Start {
				return errors.New("Post outstanding depreciation first")
			}
		}
		s.Closed = q.Start
		return nil
	}
	return invalid
}
