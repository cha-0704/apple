#!/usr/bin/env python3
"""Windows 설치 파일(.exe)을 실행하지 않고 겉정보만 읽는다.
사용법: python -I check_installer.py <설치파일.exe> [--json]
알려 주는 것: 파일 종류(32/64비트), 만든 곳(CompanyName), 제품 이름·버전, 디지털 서명 유무와 인증 기관, SHA-256.
주의: 서명이 '있다'는 것만 확인하고, 서명이 유효한지(위조·만료)는 검증하지 않는다. 최종 확인은 윈도우 속성 → 디지털 서명 탭.
"""
import hashlib, json, re, struct, sys

CA_HINTS = (b"DigiCert", b"Sectigo", b"GlobalSign", b"SSL.com", b"Certum", b"Entrust",
            b"Microsoft", b"Comodo", b"GoDaddy", b"Thawte", b"VeriSign")


def version_info(data):
    """PE 리소스의 StringFileInfo는 UTF-16LE 키=값 쌍. 키 바로 뒤의 값을 첫 번째 것만 모은다."""
    info = {}
    for key in ("CompanyName", "ProductName", "ProductVersion", "FileDescription", "FileVersion"):
        pat = key.encode("utf-16le") + rb"(?:\x00\x00)+((?:[\x20-\x7e\x80-\xff][\x00-\xff])+?)\x00\x00"
        m = re.search(pat, data)
        if m:
            try:
                val = m.group(1).decode("utf-16le", "ignore").strip()
            except Exception:
                val = ""
            if val:
                info[key] = val
    return info


def signature(data, pe):
    magic = struct.unpack_from("<H", data, pe + 24)[0]
    dd = pe + 24 + (96 if magic == 0x10B else 112)      # Data Directory 시작
    off, size = struct.unpack_from("<II", data, dd + 8 * 4)  # 4번 = Security(Authenticode)
    if not size or off + size > len(data):
        return {"signed": False}
    blob = data[off:off + size]
    cas = sorted({h.decode() for h in CA_HINTS if h in blob})
    return {"signed": True, "bytes": size, "issuers": cas}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    path = args[0]
    with open(path, "rb") as f:
        data = f.read()
    if data[:2] != b"MZ":
        sys.exit("❌ Windows 실행 파일(.exe)이 아니에요.")
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    if data[pe:pe + 4] != b"PE\x00\x00":
        sys.exit("❌ PE 헤더가 없어요. 손상됐거나 설치 파일이 아니에요.")
    machine = struct.unpack_from("<H", data, pe + 4)[0]
    result = {
        "file": path,
        "size_mb": round(len(data) / 1048576, 1),
        "arch": {0x14C: "x86 (32비트 설치기, 64비트 앱 설치기도 흔히 이렇게 만들어요)", 0x8664: "x64 (64비트)", 0xAA64: "ARM64"}.get(machine, hex(machine)),
        "sha256": hashlib.sha256(data).hexdigest(),
        **version_info(data),
        "signature": signature(data, pe),
    }
    if "--json" in sys.argv:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return
    s = result["signature"]
    print(f"파일      : {path}")
    print(f"크기/종류 : {result['size_mb']}MB · {result['arch']}")
    for k, label in (("CompanyName", "만든 곳   "), ("ProductName", "제품      "), ("FileDescription", "설명      "), ("ProductVersion", "버전      ")):
        if k in result:
            print(f"{label}: {result[k]}")
    if s["signed"]:
        print(f"서명      : ✅ 있음 ({', '.join(s['issuers']) or '인증 기관 이름 못 읽음'})")
    else:
        print("서명      : ⚠️ 없음 → 설치할 때 SmartScreen 경고가 떠요. 공식 사이트에서 받은 파일만 실행하세요.")
    print(f"SHA-256   : {result['sha256']}")


if __name__ == "__main__":
    main()
