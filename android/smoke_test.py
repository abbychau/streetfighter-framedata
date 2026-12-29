"""在模擬器安裝 APK，走一次主要畫面。用法：smoke_test.py <apk> <截圖資料夾>"""
import pathlib, re, subprocess, sys, time
import xml.etree.ElementTree as ET

apk, shots = sys.argv[1], pathlib.Path(sys.argv[2])
shots.mkdir(exist_ok=True)
APP = "md.abby.streetfighter6"
failed = []


def adb(*a, binary=False):
    r = subprocess.run(["adb", *a], capture_output=True, timeout=120)
    return r.stdout if binary else r.stdout.decode("utf8", "replace") + r.stderr.decode("utf8", "replace")


def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    raw = adb("exec-out", "cat", "/sdcard/ui.xml", binary=True)
    try:
        return list(ET.fromstring(raw).iter("node"))
    except ET.ParseError:
        return []


def label(n):
    return (n.get("text") or "") + " " + (n.get("content-desc") or "")


def find(pattern, seconds=25):
    end = time.time() + seconds
    while True:
        for n in nodes():
            box = list(map(int, re.findall(r"\d+", n.get("bounds", ""))))
            if re.search(pattern, label(n)) and len(box) == 4 and box[2] > box[0] and box[3] > box[1]:
                return (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
        if time.time() > end:
            return None
        time.sleep(1)


def tap(pattern):
    at = find(pattern)
    if at:
        adb("shell", "input", "tap", str(at[0]), str(at[1]))
        time.sleep(2)
    return at


def check(name, ok):
    print(("通過" if ok else "失敗"), name, flush=True)
    (shots / f"{len(list(shots.iterdir())):02d}-{name}.png").write_bytes(adb("exec-out", "screencap", "-p", binary=True))
    if not ok:
        failed.append(name)
        (shots / f"{name}.txt").write_text("\n".join(label(n) for n in nodes()), encoding="utf8")


def back():
    adb("shell", "input", "keyevent", "4")
    time.sleep(2)


def top():
    return "".join(re.findall(r".*(?:ResumedActivity|mCurrentFocus).*", adb("shell", "dumpsys", "activity", "activities") + adb("shell", "dumpsys", "window")))


print(adb("install", "-r", apk))
print(adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity"))
check("home", bool(find("選擇角色，查看招式幀數", 60)) and bool(find("^ ?RYU|RYU")))
tap("RYU")
check("ryu", bool(find("站姿輕拳")))
tap("連段影片")
check("videos", bool(find("按發佈日期由新到舊")))
back()
check("back-closes-sheet", find("按發佈日期由新到舊", 0) is None and bool(find("站姿輕拳")))
back()
check("back-to-home", bool(find("選擇角色，查看招式幀數")))
tap("搜尋招式")
check("search", bool(find("共 2522 招")))
tap("切換深色")
check("dark", APP in top())
adb("shell", "settings", "put", "system", "accelerometer_rotation", "0")
adb("shell", "settings", "put", "system", "user_rotation", "1")
time.sleep(3)
check("landscape", bool(find("搜尋")))
adb("shell", "settings", "put", "system", "user_rotation", "0")
time.sleep(2)
back()
check("back-from-search", bool(find("選擇角色，查看招式幀數")))
# 放在最後：YouTube 可能彈出登入視窗，一直擋在前面
tap("RYU")
tap("連段影片")
tap("ALL THE RYU COMBOS")
time.sleep(5)
print(top())
check("external-link", APP not in top())
crash = [l for l in adb("logcat", "-d").splitlines() if "FATAL EXCEPTION" in l or ("chromium" in l and "ERR_" in l)]
print("\n".join(crash))
print("失敗項目：", failed or "無")
sys.exit(bool(failed or any("FATAL" in l for l in crash)))
