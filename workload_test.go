package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func BenchmarkWorkspaceRead(b *testing.B) {
	a := open(filepath.Join(b.TempDir(), "load.db"))
	defer a.db.Close()
	s := fixture()
	for i := 0; i < 1000; i++ {
		id := fmt.Sprint(i)
		s.Deals = append(s.Deals, Deal{ID: id, Client: "Sample customer", Stage: "Won", Project: "Project", Owner: "owner", Value: 100000})
		s.Bills = append(s.Bills, Bill{ID: id, Number: "INV-" + id, DealID: id, Date: "2026-09-14", Total: 100000, Client: "Sample customer"})
		s.Work = append(s.Work, Work{ID: id, DealID: id, Title: "Sample work", Kind: "Task", Status: "Open"})
		for range 10 {
			s.Shifts = append(s.Shifts, Shift{"staff", current, current})
		}
	}
	tx, e := a.db.Begin()
	if e != nil {
		b.Fatal(e)
	}
	if e = persist(tx, s); e != nil {
		b.Fatal(e)
	}
	a.sessions["bench"] = Session{"owner", time.Now().Add(time.Hour)}
	h := routes(a)
	b.ResetTimer()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			req := httptest.NewRequest("POST", "http://"+address+"/api", strings.NewReader(`{"Action":"read"}`))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-ERP", "1")
			req.AddCookie(&http.Cookie{Name: "sid", Value: "bench"})
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != 200 || w.Body.Len() < 100000 {
				b.Error("unexpected workspace response", w.Code, w.Body.Len())
			}
		}
	})
}
