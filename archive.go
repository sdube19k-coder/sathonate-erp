package main

import (
	"bytes"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"fmt"
	"net/http"

	_ "embed"
	"github.com/go-pdf/fpdf"
	"golang.org/x/image/font/gofont/goregular"
)

//go:embed brand/wordmark.png
var logoPNG []byte

const archiveSchema = `
CREATE TABLE IF NOT EXISTS invoice_archive(id TEXT PRIMARY KEY,source TEXT NOT NULL,digest TEXT NOT NULL,payload BLOB NOT NULL);
CREATE TRIGGER IF NOT EXISTS archive_no_update BEFORE UPDATE ON invoice_archive BEGIN SELECT RAISE(ABORT,'Frozen invoice'); END;
CREATE TRIGGER IF NOT EXISTS archive_no_delete BEFORE DELETE ON invoice_archive BEGIN SELECT RAISE(ABORT,'Frozen invoice'); END;
CREATE TRIGGER IF NOT EXISTS archive_no_replace BEFORE INSERT ON invoice_archive WHEN EXISTS(SELECT 1 FROM invoice_archive WHERE id=NEW.id) BEGIN SELECT RAISE(ABORT,'Frozen invoice'); END;`

func renderInvoice(b Bill) (data []byte, err error) {
	defer func() {
		if recover() != nil {
			data = nil
			err = bad
		}
	}()
	p := fpdf.New("P", "mm", "A4", "")
	p.SetMargins(18, 17, 18)
	p.SetAutoPageBreak(true, 23)
	p.AddUTF8FontFromBytes("Go", "", goregular.TTF)
	opts := fpdf.ImageOptions{ImageType: "PNG"}
	p.RegisterImageOptionsReader("brand", opts, bytes.NewReader(logoPNG))
	p.SetFooterFunc(func() {
		p.SetY(-17)
		p.SetFont("Go", "", 8)
		p.SetTextColor(86, 86, 120)
		p.CellFormat(174, 6, fmt.Sprintf("Sathonate    /    %s      •      Invoice layout 1      /      Page %d", b.Number, p.PageNo()), "", 0, "R", false, 0, "")
	})
	p.AddPage()
	p.ImageOptions("brand", 18, 17, 48, 0, false, opts, 0, "")
	p.SetY(35)
	line := func(size float64, v string) {
		if v == "" {
			return
		}
		p.SetFont("Go", "", size)
		p.MultiCell(174, 6, v, "", "L", false)
	}
	label := func(v string) { p.Ln(3); p.SetTextColor(94, 65, 178); line(10, v); p.SetTextColor(28, 36, 69) }
	money := func(n int64) string { return fmt.Sprintf("INR %d.%02d", n/100, n%100) }
	g := b.GST
	kind := "INVOICE"
	if g.Seller.Registration == "" {
		kind = "SAMPLE INVOICE"
	} else if g.Seller.Registration == "Regular" {
		kind = "TAX INVOICE    /    Reverse charge No"
	}
	label(kind)
	line(16, b.Number)
	line(10, b.Date+"    /    Due "+b.Due)
	label("SUPPLIER")
	line(12, g.Seller.LegalName)
	line(10, g.Seller.Address)
	line(10, g.Seller.GSTIN)
	label("BILL TO")
	line(12, b.Client)
	line(10, b.Contact)
	line(10, g.BillingAddress)
	line(10, g.BuyerGSTIN)
	if g.POS != "" {
		line(10, "Place of supply "+g.POS+"     HSN/SAC "+g.HSN)
	}
	label("DESCRIPTION                                         QUANTITY / UNIT PRICE / AMOUNT")
	lines := b.Lines
	if len(lines) == 0 {
		lines = []Line{{b.Description, b.Qty, b.Rate}}
	} else {
		line(11, b.Description)
	}
	for _, x := range lines {
		line(11, x.Description)
		line(10, fmt.Sprintf("%d    ×    %s    =    %s", x.Qty, money(x.Rate), money(x.Qty*x.Rate)))
	}
	base := b.Qty*b.Rate - b.Discount
	line(10, "Discount    "+money(b.Discount)+"     /     Net    "+money(base))
	line(10, fmt.Sprintf("Tax rate    %d.%02d%%", b.Tax/100, b.Tax%100))
	for _, x := range []struct {
		k string
		n int64
	}{{"CGST", g.CGST}, {"SGST", g.SGST}, {"UTGST", g.UTGST}, {"IGST", g.IGST}} {
		if x.n > 0 {
			line(10, x.k+"    "+money(x.n))
		}
	}
	if g.Seller.Registration == "" {
		line(10, "Sample tax    "+money(b.Total-base))
	}
	label("TOTAL")
	line(15, money(b.Total))
	line(10, b.Terms)
	if p.GetY() > 218 {
		p.AddPage()
	}
	label("APPROVED COPY")
	if b.Seal != "" {
		for i, art := range []string{b.Seal, b.Autograph} {
			buf, e := base64.StdEncoding.DecodeString(art)
			if e != nil {
				return nil, e
			}
			name := fmt.Sprint(i)
			info := p.RegisterImageOptionsReader(name, opts, bytes.NewReader(buf))
			w, h := info.Extent()
			scale := min(47/w, 23/h)
			p.ImageOptions(name, 18+float64(i)*54, p.GetY(), w*scale, h*scale, false, opts, 0, "")
		}
		p.Ln(25)
	} else {
		line(10, "SAMPLE SEAL")
	}
	line(10, b.Signer+"    /    "+b.Signed)
	line(8, "Document SHA-256    "+documentHash(b))
	var out bytes.Buffer
	err = p.Output(&out)
	return out.Bytes(), err
}
func storeArchive(tx *sql.Tx, s *State, id string) error {
	b, e := s.invoiceFor(id)
	if e != nil {
		return e
	}
	raw, e := renderInvoice(b)
	if e != nil {
		return e
	}
	encrypted, e := protect(raw, true)
	if e != nil {
		return e
	}
	digest := fmt.Sprintf("%x", sha256.Sum256(raw))
	if _, e = tx.Exec("INSERT INTO invoice_archive VALUES(?,?,?,?)", id, documentHash(b), digest, encrypted); e != nil {
		return e
	}
	if s.Archives == nil {
		s.Archives = map[string]string{}
	}
	s.Archives[id] = digest
	return nil
}
func readArchive(tx *sql.Tx, b Bill, expected string) ([]byte, error) {
	var source, digest string
	var encrypted []byte
	if e := tx.QueryRow("SELECT source,digest,payload FROM invoice_archive WHERE id=?", b.ID).Scan(&source, &digest, &encrypted); e != nil {
		return nil, e
	}
	raw, e := protect(encrypted, false)
	if e != nil || digest != expected || source != documentHash(b) || fmt.Sprintf("%x", sha256.Sum256(raw)) != digest {
		return nil, bad
	}
	return raw, nil
}
func (s *State) downloadArchive(w http.ResponseWriter, tx *sql.Tx, id, me string) {
	b, e := s.invoiceFor(id)
	p := s.Roles[s.Users[me].Role]
	portal := s.Portals[me]
	if e != nil || !(has(p, "Finance") || has(p, "Sign") || portal != "" && portal == b.DealID) || s.Archives[id] == "" {
		http.Error(w, "Unavailable", 404)
		return
	}
	raw, e := readArchive(tx, b, s.Archives[id])
	if e != nil {
		http.Error(w, "Archive verification failed", 500)
		return
	}
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", "attachment; filename=invoice.pdf")
	w.Header().Set("X-Archive-SHA256", s.Archives[id])
	w.Write(raw)
}
