package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base32"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/sys/windows"
	"strings"
	"time"
	"unsafe"
)

const marker = "SATHONATE-DPAPI-1:"

func protect(b []byte, encrypt bool) ([]byte, error) {
	if len(b) == 0 || uint64(len(b)) > 1<<31 {
		return nil, errors.New("invalid payload")
	}
	in := windows.DataBlob{Size: uint32(len(b)), Data: &b[0]}
	var out windows.DataBlob
	var err error
	if encrypt {
		err = windows.CryptProtectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	} else {
		err = windows.CryptUnprotectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	}
	if err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	return append([]byte(nil), unsafe.Slice(out.Data, int(out.Size))...), nil
}
func decodeWorkspace(raw string, s *State) error {
	if !strings.HasPrefix(raw, marker) {
		return json.Unmarshal([]byte(raw), s)
	}
	data, e := base64.StdEncoding.DecodeString(raw[len(marker):])
	if e != nil {
		return e
	}
	plain, e := protect(data, false)
	if e != nil {
		return errors.New("cannot unlock database with this Windows account")
	}
	return json.Unmarshal(plain, s)
}
func persist(tx *sql.Tx, s State) error {
	b, e := json.Marshal(s)
	if e != nil {
		return e
	}
	ciphertext, e := protect(b, true)
	if e != nil {
		return e
	}
	_, e = tx.Exec("INSERT OR REPLACE INTO workspace VALUES(1,?)", marker+base64.StdEncoding.EncodeToString(ciphertext))
	if e != nil {
		return e
	}
	return tx.Commit()
}

type Factor struct {
	Secret   string
	Last     int64
	Recovery [32]byte
}

func generateSecret() string {
	b := make([]byte, 20)
	rand.Read(b)
	return base32.StdEncoding.EncodeToString(b)
}
func otp(secret string, tick int64) string {
	key, e := base32.StdEncoding.DecodeString(secret)
	if e != nil || len(key) < 16 {
		return ""
	}
	var b [8]byte
	binary.BigEndian.PutUint64(b[:], uint64(tick))
	h := hmac.New(sha1.New, key)
	h.Write(b[:])
	d := h.Sum(nil)
	i := d[len(d)-1] & 15
	return fmt.Sprintf("%06d", (binary.BigEndian.Uint32(d[i:i+4])&0x7fffffff)%1000000)
}
func (f *Factor) consume(code string, now time.Time) bool {
	code = strings.TrimSpace(code)
	if len(code) > 16 {
		h := sha256.Sum256([]byte(code))
		if subtle.ConstantTimeCompare(f.Recovery[:], h[:]) == 1 {
			f.Recovery = [32]byte{}
			return true
		}
		return false
	}
	if len(code) != 6 {
		return false
	}
	for tick := now.Unix()/30 - 1; tick <= now.Unix()/30+1; tick++ {
		if tick > f.Last && hmac.Equal([]byte(otp(f.Secret, tick)), []byte(code)) {
			f.Last = tick
			return true
		}
	}
	return false
}
func (s *State) security(q Request, me string, now time.Time) error {
	if q.Action == "revoke" {
		return nil
	}
	if bcrypt.CompareHashAndPassword([]byte(s.Users[me].Hash), []byte(q.Password)) != nil {
		return errors.New("Incorrect password")
	}
	if s.Factors == nil {
		s.Factors = map[string]Factor{}
	}
	f := s.Factors[me]
	if q.Action == "enableMFA" {
		raw, e := base32.StdEncoding.DecodeString(q.Secret)
		if f.Secret != "" || e != nil || len(raw) != 20 || len(q.Recovery) < 24 {
			return errors.New("Generate new setup details")
		}
		f = Factor{Secret: q.Secret, Recovery: sha256.Sum256([]byte(q.Recovery))}
	}
	if q.Action == "enableMFA" && len(strings.TrimSpace(q.Code)) != 6 {
		return errors.New("Confirm with a six digit code")
	}
	if f.Secret == "" || !f.consume(q.Code, now) {
		return errors.New("Enter a fresh authenticator code")
	}
	if q.Action == "disableMFA" {
		delete(s.Factors, me)
	} else {
		s.Factors[me] = f
	}
	return nil
}
