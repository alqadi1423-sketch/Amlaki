"""Taps through the app on the emulator and reports what each tap did."""
import re, subprocess, time, xml.etree.ElementTree as ET

def sh(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True).stdout

def dump():
    sh("adb shell uiautomator dump /sdcard/ui.xml >/dev/null")
    return ET.fromstring(sh("adb shell cat /sdcard/ui.xml"))

def labels(root):
    out = []
    for n in root.iter("node"):
        t = (n.get("text") or n.get("content-desc") or "").strip()
        if t:
            out.append(t)
    return out

def tap(label):
    root = dump()
    for n in root.iter("node"):
        t = (n.get("text") or "") + "|" + (n.get("content-desc") or "")
        if label in t:
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            sh(f"adb shell input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
            time.sleep(3)
            return True
    print(f"!! NOT FOUND: {label}")
    return False

def report(step):
    ls = labels(dump())
    print(f"--- after {step}: {len(ls)} labels:", " | ".join(ls[:45]))

failures = []

def expect(step, label, wanted):
    """Taps `label` and checks that `wanted` is on screen afterwards."""
    found = tap(label)
    ls = labels(dump())
    ok = found and any(wanted in t for t in ls)
    print(f"{'PASS' if ok else 'FAIL'}: {step} (tap '{label}', expect '{wanted}')")
    if not ok:
        failures.append(step)
        print("   on screen:", " | ".join(ls[:40]))

report("launch")
expect("open finance tab", "المالية", "كل ريال، في مكانه.")
expect("open the add payment form", "إضافة دفعة", "حفظ الدفعة")
expect("close the form", "إلغاء وإغلاق النموذج", "كل ريال، في مكانه.")
expect("switch to payments", "الدفعات", "الدفعات المحصّلة")
expect("open more tab", "المزيد", "الإعدادات")
expect("open collections tab", "التحصيل", "اعرف من عليه مستحقات")

print(sh("adb logcat -d -v brief | grep -E 'E/ReactNativeJS|FATAL' | tail -30"))
if failures:
    raise SystemExit(f"{len(failures)} smoke step(s) failed: {failures}")
print("All smoke steps passed.")
