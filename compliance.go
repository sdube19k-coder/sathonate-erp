package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
)

type Registration struct{ IRN, Ack, Date, RecordedBy, DocumentHash string }
type Filing struct{ Period, Kind, Reference, Date, RecordedBy, GSTIN string }
type Compliance struct {
	Registrations map[string]Registration
	Filings       []Filing
}

var irnPattern = regexp.MustCompile("^[A-Fa-f0-9]{64}$")

func documentHash(b Bill) string {
	b.Paid = 0
	data, _ := json.Marshal(b)
	h := sha256.Sum256(data)
	return hex.EncodeToString(h[:])
}
func (s *State) complianceAction(q Request, me, now string) error {
	bad := errors.New("Check the recorded government reference, date and invoice")
	if !has(s.Roles[s.Users[me].Role], "Finance") {
		return bad
	}
	if q.Action == "filing" {
		f := q.Filing
		if !validGSTIN(f.GSTIN) || !monthOK(f.Period) || !validDate(f.Date) || f.Date > istDay(now) || f.Date[:7] < f.Period || !has([]string{"GSTR-1", "GSTR-3B"}, f.Kind) || len(strings.TrimSpace(f.Reference)) < 5 {
			return bad
		}
		if f.GSTIN != s.TaxProfile.GSTIN {
			return bad
		}
		for _, v := range s.Filings {
			if v.Kind == f.Kind && v.Period == f.Period && v.GSTIN == f.GSTIN || clean(v.Reference) == clean(f.Reference) {
				return errors.New("Duplicate filing record")
			}
		}
		f.RecordedBy = me
		s.Filings = append(s.Filings, f)
		return nil
	}
	for _, b := range s.Bills {
		if b.ID != q.Target || b.Signer == "" || b.GST.Seller.Registration != "Regular" || b.GST.BuyerGSTIN == "" {
			continue
		}
		r := q.Registration
		if !irnPattern.MatchString(r.IRN) || !validDate(r.Date) || r.Date < b.Date || r.Date > istDay(now) || strings.TrimSpace(r.Ack) == "" || s.Registrations[b.ID].IRN != "" {
			return bad
		}
		for _, v := range s.Registrations {
			if strings.EqualFold(v.IRN, r.IRN) || v.Ack == r.Ack {
				return errors.New("Duplicate invoice acknowledgment")
			}
		}
		if s.Registrations == nil {
			s.Registrations = map[string]Registration{}
		}
		r.RecordedBy = me
		r.DocumentHash = documentHash(b)
		s.Registrations[b.ID] = r
		return nil
	}
	return bad
}
