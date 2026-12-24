package main

import (
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"regexp"
	"strings"
	"time"
)

type ExportDetails struct {
	SellerCity, BuyerCity, Type, Unit string
	SellerPin, BuyerPin               int
}
type Attestation struct{ Fingerprint, Signer, Date, Hash, Signature, Certificate string }
type Signing struct {
	TrustedCertificate string
	Attestations       map[string]Attestation
}

func canonical(b Bill) []byte { b.Paid = 0; v, _ := json.Marshal(b); return v }
func (s *State) invoiceFor(id string) (Bill, error) {
	for _, b := range s.Bills {
		if b.ID == id && b.Signer != "" {
			return b, nil
		}
	}
	return Bill{}, errors.New("Select an approved invoice")
}
func (s *State) attest(q Request, me, now string) error {
	p := s.Roles[s.Users[me].Role]
	if q.Action == "trustCertificate" {
		hash := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(q.Name), ":", ""))
		if !has(p, "Admin") || !irnPattern.MatchString(hash) {
			return errors.New("Enter the independently verified SHA-256 certificate fingerprint")
		}
		s.TrustedCertificate = hash
		return nil
	}
	if !has(p, "Sign") || s.TrustedCertificate == "" || s.Attestations[q.Target].Hash != "" {
		return errors.New("Check signer access, certificate and invoice status")
	}
	b, e := s.invoiceFor(q.Target)
	if e != nil {
		return e
	}
	block, _ := pem.Decode([]byte(q.Name))
	if block == nil || block.Type != "CERTIFICATE" || strings.Contains(q.Name, "PRIVATE KEY") {
		return errors.New("Supply only the public certificate in PEM format")
	}
	cert, e := x509.ParseCertificate(block.Bytes)
	if e != nil {
		return errors.New("Invalid public certificate")
	}
	fingerprint := sha256.Sum256(cert.Raw)
	t, e := time.Parse(time.RFC3339, now)
	if e != nil || hex.EncodeToString(fingerprint[:]) != s.TrustedCertificate || t.Before(cert.NotBefore) || t.After(cert.NotAfter) || cert.IsCA || cert.KeyUsage&(x509.KeyUsageDigitalSignature|x509.KeyUsageContentCommitment) == 0 {
		return errors.New("Certificate pin, validity or key usage failed")
	}
	key, ok := cert.PublicKey.(*rsa.PublicKey)
	if !ok || key.N.BitLen() < 2048 {
		return errors.New("RSA 2048 bits or stronger required")
	}
	sig, e := base64.StdEncoding.DecodeString(strings.TrimSpace(q.End))
	hash := sha256.Sum256(canonical(b))
	if e != nil || rsa.VerifyPKCS1v15(key, crypto.SHA256, hash[:], sig) != nil {
		return errors.New("Detached signature does not match this invoice")
	}
	if s.Attestations == nil {
		s.Attestations = map[string]Attestation{}
	}
	s.Attestations[b.ID] = Attestation{s.TrustedCertificate, cert.Subject.CommonName, now, hex.EncodeToString(hash[:]), q.End, string(pem.EncodeToMemory(block))}
	return nil
}

var unitCode = regexp.MustCompile("^[A-Z]{3}$")

func inv01(b Bill, x ExportDetails) (map[string]any, error) {
	g := b.GST
	if b.Signer == "" || g.Seller.Registration != "Regular" || !validGSTIN(g.Seller.GSTIN) || !validGSTIN(g.BuyerGSTIN) || len(b.Lines) > 1 || x.SellerPin < 100000 || x.SellerPin > 999999 || x.BuyerPin < 100000 || x.BuyerPin > 999999 || strings.TrimSpace(x.SellerCity) == "" || strings.TrimSpace(x.BuyerCity) == "" || !has([]string{"Goods", "Service"}, x.Type) || !unitCode.MatchString(x.Unit) {
		return nil, errors.New("Requires a signed, single-line domestic B2B invoice, locations, PIN codes and three-letter UQC")
	}
	dt, e := time.Parse(time.DateOnly, b.Date)
	if e != nil {
		return nil, e
	}
	qty, rate, desc := b.Qty, b.Rate, b.Description
	if len(b.Lines) == 1 {
		qty = b.Lines[0].Qty
		rate = b.Lines[0].Rate
		desc = b.Lines[0].Description
	}
	gross := qty * rate
	base := gross - b.Discount
	if base+g.CGST+g.SGST+g.UTGST+g.IGST != b.Total {
		return nil, errors.New("Tax amounts do not reconcile")
	}
	m := func(n int64) float64 { return float64(n) / 100 }
	service := "N"
	if x.Type == "Service" {
		service = "Y"
	}
	type obj = map[string]any
	return obj{"Version": "1.1", "TranDtls": obj{"TaxSch": "GST", "SupTyp": "B2B", "RegRev": "N", "IgstOnIntra": "N"},
		"DocDtls":    obj{"Typ": "INV", "No": b.Number, "Dt": dt.Format("02/01/2006")},
		"SellerDtls": obj{"Gstin": g.Seller.GSTIN, "LglNm": g.Seller.LegalName, "Addr1": g.Seller.Address, "Loc": x.SellerCity, "Pin": x.SellerPin, "Stcd": g.Seller.State},
		"BuyerDtls":  obj{"Gstin": g.BuyerGSTIN, "LglNm": b.Client, "Addr1": g.BillingAddress, "Loc": x.BuyerCity, "Pin": x.BuyerPin, "Stcd": g.BuyerGSTIN[:2], "Pos": g.POS},
		"ItemList":   []obj{{"SlNo": "1", "PrdDesc": desc, "IsServc": service, "HsnCd": g.HSN, "Qty": qty, "Unit": x.Unit, "UnitPrice": m(rate), "TotAmt": m(gross), "Discount": m(b.Discount), "AssAmt": m(base), "GstRt": m(b.Tax), "IgstAmt": m(g.IGST), "CgstAmt": m(g.CGST), "SgstAmt": m(g.SGST + g.UTGST), "TotItemVal": m(b.Total)}},
		"ValDtls":    obj{"AssVal": m(base), "CgstVal": m(g.CGST), "SgstVal": m(g.SGST + g.UTGST), "IgstVal": m(g.IGST), "TotInvVal": m(b.Total)}}, nil
}
