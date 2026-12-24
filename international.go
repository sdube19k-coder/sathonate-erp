package main

import (
	"errors"
	"math/big"
	"regexp"
	"strings"
)

type Band struct{ UpTo, Rate int64 }
type ForeignPay struct {
	Currency, RateDate, Reference                                                                  string
	FX, Salary, Additional, Allowance, Tax, Employee, Employer, Other, Reduction, Net, EmployerINR int64
	Bands                                                                                          []Band
}

var countryPattern = regexp.MustCompile("^[A-Z]{2}$")

func convertINR(amount, rate int64) int64 {
	n := new(big.Int).Mul(big.NewInt(amount), big.NewInt(rate))
	n.Add(n, big.NewInt(500000))
	return n.Quo(n, big.NewInt(1000000)).Int64()
}
func (s *State) international(r *PayRun, now string) error {
	x := r.Foreign
	p := r.Rules
	p.Country = clean(p.Country)
	if !countryPattern.MatchString(p.Country) || p.Country == "IN" || strings.TrimSpace(p.Region) == "" || strings.TrimSpace(p.Review) == "" || strings.TrimSpace(x.Reference) == "" || !validDate(x.RateDate) || x.RateDate > istDay(now) || x.FX < 1 || x.FX > 10000000000 || !has(strings.Fields("USD EUR GBP CAD AUD NZD AED SAR SGD HKD CHF ZAR MYR PHP THB BDT PKR NPR LKR MXN BRL PLN SEK NOK DKK ILS QAR CNY NZD"), x.Currency) {
		return errors.New("Check work country, two-decimal currency, exchange rate, date and review references")
	}
	for _, n := range []int64{x.Salary, x.Additional, x.Allowance, x.Employee, x.Employer, x.Other} {
		if n < 0 || n > 100000000000 {
			return bad
		}
	}
	if x.Salary == 0 || len(x.Bands) > 16 {
		return bad
	}
	r.Base = x.Salary
	if e := s.prorate(r); e != nil {
		return e
	}
	x.Reduction = r.Loss
	gross := r.Base + x.Additional
	taxable := max(0, gross-x.Allowance)
	last, total := int64(0), int64(0)
	for i, b := range x.Bands {
		if b.Rate < 0 || b.Rate > 10000 || b.UpTo < 0 || b.UpTo > 1000000000000 || b.UpTo == 0 && i != len(x.Bands)-1 || b.UpTo != 0 && b.UpTo <= last {
			return errors.New("Use increasing monthly thresholds with an uncapped final band")
		}
		limit := b.UpTo
		if limit == 0 {
			limit = taxable
		}
		total += max(0, min(taxable, limit)-last) * b.Rate
		last = limit
	}
	if len(x.Bands) == 0 || x.Bands[len(x.Bands)-1].UpTo != 0 {
		return errors.New("Provide a final tax band with zero upper limit")
	}
	x.Tax = (total + 5000) / 10000
	x.Net = gross - x.Tax - x.Employee - x.Other
	if x.Net <= 0 {
		return errors.New("Deductions exhaust monthly earnings")
	}
	fx := func(n int64) int64 { return convertINR(n, x.FX) }
	r.ContractBase = fx(x.Salary)
	r.Base = fx(r.Base)
	r.Loss = r.ContractBase - r.Base
	r.Bonus = fx(gross) - r.Base
	r.Deductions = fx(gross) - fx(x.Net)
	r.TDS = 0
	x.EmployerINR = fx(x.Employer)
	if r.Base <= 0 || fx(x.Net) <= 0 || fx(gross) > 1e12 || x.EmployerINR > 1e12 {
		return bad
	}
	r.Rules = PayRules{Country: p.Country, Region: p.Region, Review: p.Review, PFMode: "None", ESIMode: "None", Other: r.Deductions}
	return nil
}
func (s *State) foreignJournal(r PayRun, now string) {
	x := r.Foreign
	tax := min(r.Deductions, convertINR(x.Tax, x.FX))
	employee := min(r.Deductions-tax, convertINR(x.Employee, x.FX))
	s.post(now, r.ID, "Salary expense", "Foreign withholding payable", tax)
	s.post(now, r.ID, "Salary expense", "Foreign contributions payable", employee)
	s.post(now, r.ID, "Salary expense", "Deductions payable", r.Deductions-tax-employee)
	s.post(now, r.ID, "Employer contributions", "Foreign contributions payable", x.EmployerINR)
}
