package main

import (
	"errors"
	"strings"
)

type PayRules struct {
	Country, Region, PFMode, ESIMode, Review      string
	PFWage, EPSWage, ESIWage, PT, LWF, CompanyLWF int64
	PF, EmployerPF, EPS, ESI, EmployerESI, Other  int64
}

func (r *PayRun) calculateContributions() error {
	p := &r.Rules
	if p.Country == "" {
		r.Rules = PayRules{}
		return nil
	}
	p.Country = clean(p.Country)
	bad := errors.New("Review the country, region, coverage and applicable statutory wages")
	if len(p.Country) != 2 || strings.Trim(p.Country, "ABCDEFGHIJKLMNOPQRSTUVWXYZ") != "" || strings.TrimSpace(p.Region) == "" || strings.TrimSpace(p.Review) == "" {
		return bad
	}
	gross := r.Base + r.Bonus
	for _, n := range []int64{p.PFWage, p.EPSWage, p.ESIWage, p.PT, p.LWF, p.CompanyLWF, p.Other} {
		if n < 0 || n > gross {
			return bad
		}
	}
	p.PF = 0
	p.EPS = 0
	p.EmployerPF = 0
	p.ESI = 0
	p.EmployerESI = 0
	if p.Country != "IN" && (p.PFMode != "None" || p.ESIMode != "None" || p.PT+p.LWF+p.CompanyLWF+r.TDS != 0) {
		return errors.New("Use reviewed local deductions for overseas payroll. India rules are disabled")
	}
	if p.PFMode == "None" {
		if p.PFWage != 0 || p.EPSWage != 0 {
			return bad
		}
	} else {
		if p.PFWage == 0 || p.EPSWage > p.PFWage || !has([]string{"12%", "10%"}, p.PFMode) {
			return bad
		}
		rate := int64(12)
		if p.PFMode == "10%" {
			rate = 10
		}
		p.PF = (p.PFWage*rate + 5000) / 10000 * 100
		p.EPS = (p.EPSWage*833 + 500000) / 1000000 * 100
		p.EmployerPF = p.PF - p.EPS
		if p.EmployerPF < 0 {
			return bad
		}
	}
	if p.ESIMode == "None" {
		if p.ESIWage != 0 {
			return bad
		}
	} else {
		if !has([]string{"Covered", "Employee exempt"}, p.ESIMode) || p.ESIWage == 0 {
			return bad
		}
		if p.ESIMode == "Covered" {
			p.ESI = (p.ESIWage*75 + 999999) / 1000000 * 100
		}
		p.EmployerESI = (p.ESIWage*325 + 999999) / 1000000 * 100
	}
	r.Deductions = p.Other + p.PF + p.ESI + p.PT + p.LWF
	if r.Deductions+r.TDS > gross {
		return bad
	}
	return nil
}
func (s *State) postContributions(now string, r PayRun) {
	p := r.Rules
	for _, v := range []struct {
		account           string
		employee, company int64
	}{
		{"Provident fund payable", p.PF, p.EmployerPF}, {"Pension payable", 0, p.EPS}, {"ESI payable", p.ESI, p.EmployerESI}, {"Professional tax payable", p.PT, 0}, {"Welfare fund payable", p.LWF, p.CompanyLWF},
	} {
		s.post(now, r.ID, "Salary expense", v.account, v.employee)
		s.post(now, r.ID, "Employer contributions", v.account, v.company)
	}
	s.post(now, r.ID, "Salary expense", "Deductions payable", r.Deductions-p.PF-p.ESI-p.PT-p.LWF)
}
