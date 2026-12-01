import os, requests, time

TOKEN = os.getenv("TOKEN")
URL = f"https://api.telegram.org/bot{TOKEN}"

def kirim(chat_id, teks):
    requests.post(f"{URL}/sendMessage", json={"chat_id": chat_id, "text": teks})

def jalan():
    offset = 0
    print("Bot Desa Sungai Jalau jalan!")
    while True:
        try:
            r = requests.get(f"{URL}/getUpdates", params={"offset": offset, "timeout": 30}).json()
            for u in r.get("result", []):
                offset = u["update_id"] + 1
                msg = u.get("message", {})
                chat_id = msg.get("chat", {}).get("id")
                teks = msg.get("text", "").lower()
                if not chat_id: continue

                if "/start" in teks or "halo" in teks or "hai" in teks:
                    balas = "Halo Kak! Selamat datang di Layanan Desa Sungai Jalau 🙏\n\nKetik:\nSURAT - urus surat\nJADWAL - jadwal kantor desa\nLAPOR - lapor jalan rusak / lampu mati"
                elif "surat" in teks:
                    balas = "Untuk urus surat, bawa KTP & KK ke Kantor Desa ya Kak.\nMau urus surat apa? (Domisili / SKTM / Usaha)"
                elif "jadwal" in teks:
                    balas = "Jadwal Kantor Desa:\nSenin - Jumat: 08.00 - 15.00\nPosyandu: Setiap Jumat minggu ke-2"
                elif "lapor" in teks:
                    balas = "Silahkan ketik laporan Kak, contoh: LAPOR jalan rusak di RT 02. Nanti diteruskan ke perangkat desa."
                else:
                    balas = "Maaf Kak, bot belum paham. Ketik HALO untuk liat menu ya."
                kirim(chat_id, balas)
        except Exception as e:
            print(e)
            time.sleep(5)

if _name_ == "_main_":
    jalan()
