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

report("launch")
for step in ["المالية", "إضافة دفعة", "إلغاء وإغلاق النموذج", "الدفعات", "هذا العام", "المزيد", "التنبيهات"]:
    ok = tap(step)
    report(step if ok else step + " (skipped)")
    sh("adb logcat -d -v brief | grep -E 'ReactNativeJS|AndroidRuntime' | tail -5")
print(sh("adb logcat -d -v brief | grep -E 'E/ReactNativeJS|W/ReactNativeJS|FATAL' | tail -30"))
