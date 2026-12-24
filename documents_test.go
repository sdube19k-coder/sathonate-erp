package main

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"math/big"
	"testing"
	"time"
)

func TestInvoiceExportAndAttestation(t *testing.T) {
	s := fixture()
	b := Bill{ID: "invoice", Client: "Example", Number: "T-1", Signer: "Reviewer", Date: "2026-12-18", Qty: 1, Rate: 1000000, Total: 1180000, Tax: 1800, GST: GST{Seller: TaxProfile{GSTIN: "27AAPFU0939F1ZV", Registration: "Regular", State: "27"}, BuyerGSTIN: "27AAPFU0939F1ZV", POS: "27", HSN: "998314", CGST: 90000, SGST: 90000}}
	x := ExportDetails{SellerCity: "Mumbai", BuyerCity: "Pune", SellerPin: 400001, BuyerPin: 411001, Unit: "OTH", Type: "Service"}
	if _, e := inv01(b, x); e != nil {
		t.Fatal(e)
	}
	x.SellerPin = 1
	if _, e := inv01(b, x); e == nil {
		t.Fatal("invalid PIN accepted")
	}
	s.Bills = []Bill{b}
	key, e := rsa.GenerateKey(rand.Reader, 2048)
	if e != nil {
		t.Fatal(e)
	}
	now, _ := time.Parse(time.RFC3339, current)
	cert := &x509.Certificate{SerialNumber: big.NewInt(7), NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature}
	der, e := x509.CreateCertificate(rand.Reader, cert, cert, &key.PublicKey, key)
	if e != nil {
		t.Fatal(e)
	}
	pin := sha256.Sum256(der)
	hash := sha256.Sum256(canonical(b))
	sig, e := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, hash[:])
	if e != nil {
		t.Fatal(e)
	}
	q := Request{Action: "attest", Target: b.ID, Name: string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})), End: base64.StdEncoding.EncodeToString(sig)}
	check(t, &s, "owner", q, false)
	check(t, &s, "owner", Request{Action: "trustCertificate", Name: hex.EncodeToString(pin[:])}, true)
	check(t, &s, "owner", q, true)
	check(t, &s, "owner", q, false)
}
