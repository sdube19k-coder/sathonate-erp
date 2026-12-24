package main

import (
	"errors"
	"regexp"
	"strconv"
	"strings"
)

type TaxProfile struct{ LegalName, Address, GSTIN, State, Registration string }
type GST struct {
	Seller                               TaxProfile
	BuyerGSTIN, BillingAddress, POS, HSN string
	CGST, SGST, UTGST, IGST              int64
}
type Estimate struct{ Gross, Taxable, Tax, Relief, Cess, Annual, Remaining, Monthly int64 }

var gstPattern = regexp.MustCompile("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
var invoicePattern = regexp.MustCompile("^[0-9A-Za-z/-]{1,16}$")
var hsnPattern = regexp.MustCompile("^([0-9]{4}|[0-9]{6}|[0-9]{8})$")

func stateCode(code string) bool {
	n, e := strconv.Atoi(code)
	return e == nil && len(code) == 2 && n >= 1 && n <= 38 && n != 25 && n != 28
}
func validGSTIN(id string) bool {
	if !gstPattern.MatchString(id) || !stateCode(id[:2]) {
		return false
	}
	const digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
	sum := 0
	for i := 0; i < 14; i++ {
		n := strings.IndexByte(digits, id[i]) * (1 + i%2)
		sum += n/36 + n%36
	}
	return digits[(36-sum%36)%36] == id[14]
}
func fiscal(date string) int {
	if !validDate(date) {
		return 0
	}
	y, _ := strconv.Atoi(date[:4])
	if date[5:7] < "04" {
		y--
	}
	return y
}
func (s *State) setTax(p TaxProfile) error {
	p.GSTIN = strings.ToUpper(strings.TrimSpace(p.GSTIN))
	if !stateCode(p.State) || strings.TrimSpace(p.LegalName) == "" || strings.TrimSpace(p.Address) == "" {
		return errors.New("Enter the supplier name, address and two-digit state code")
	}
	switch p.Registration {
	case "Regular":
		if !validGSTIN(p.GSTIN) || p.GSTIN[:2] != p.State {
			return errors.New("Check GSTIN format, checksum and state code")
		}
	case "Unregistered":
		if p.GSTIN != "" {
			return errors.New("Remove GSTIN for unregistered billing")
		}
	default:
		return errors.New("Select a supported registration type")
	}
	s.TaxProfile = p
	return nil
}
func (s *State) calculateGST(b *Bill) error {
	base := b.Qty*b.Rate - b.Discount
	b.Total = base
	g := GST{Seller: s.TaxProfile, BuyerGSTIN: strings.ToUpper(strings.TrimSpace(b.GST.BuyerGSTIN)), POS: b.GST.POS, BillingAddress: b.GST.BillingAddress, HSN: b.GST.HSN}
	b.GST = GST{}
	if s.TaxProfile.Registration == "" {
		// Preserve sample billing for existing local demonstration workspaces.
		b.Total += (base*b.Tax + 5000) / 10000
		return nil
	}
	if !invoicePattern.MatchString(b.Number) || !stateCode(g.POS) || strings.TrimSpace(g.BillingAddress) == "" {
		return errors.New("Check invoice number, billing address and two-digit place of supply")
	}
	if g.BuyerGSTIN != "" && !validGSTIN(g.BuyerGSTIN) {
		return errors.New("Check buyer GSTIN checksum and format")
	}
	if g.Seller.Registration == "Unregistered" {
		if b.Tax != 0 {
			return errors.New("Unregistered suppliers cannot collect GST")
		}
	} else {
		if !hsnPattern.MatchString(g.HSN) || b.Tax <= 0 {
			return errors.New("Enter a 4, 6 or 8 digit HSN/SAC and positive GST rate for a domestic taxable supply")
		}
		if g.POS != g.Seller.State {
			g.IGST = (base*b.Tax + 5000) / 10000
		} else {
			g.CGST = (base*b.Tax + 10000) / 20000
			if has([]string{"04", "26", "31", "35", "38"}, g.POS) {
				g.UTGST = g.CGST
			} else {
				g.SGST = g.CGST
			}
		}
	}
	b.GST = g
	b.Total += g.CGST + g.SGST + g.UTGST + g.IGST
	return nil
}

// All amounts are in paise. This estimate excludes special-rate income and surcharge.
func salaryEstimate(gross, withheld int64, month string) (Estimate, error) {
	var a Estimate
	if !monthOK(month) || month < "2026-04" || month > "2027-03" || gross <= 0 || gross > 507500000 || withheld < 0 || withheld > gross {
		return a, errors.New("Supported salary projection is April 2026 to March 2027 up to ₹50 lakh taxable salary")
	}
	a.Gross = gross
	a.Taxable = (max(int64(0), gross-7500000) + 500) / 1000 * 1000
	for i, rate := range []int64{0, 5, 10, 15, 20, 25, 30} {
		n := max(int64(0), a.Taxable-int64(i)*40000000)
		if i < 6 {
			n = min(n, 40000000)
		}
		a.Tax += n * rate / 100
	}
	a.Relief = max(int64(0), a.Tax-max(int64(0), a.Taxable-120000000))
	tax := a.Tax - a.Relief
	a.Cess = (tax*4 + 50) / 100
	a.Annual = (tax + a.Cess + 500) / 1000 * 1000
	a.Remaining = max(int64(0), a.Annual-withheld)
	m, _ := strconv.Atoi(month[5:])
	count := int64(12 - (m+8)%12)
	a.Monthly = (a.Remaining + count/2) / count
	return a, nil
}
