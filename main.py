import os
import logging
from telegram import Update, ReplyKeyboardMarkup
from telegram.ext import ApplicationBuilder, CommandHandler, MessageHandler, ContextTypes, filters

TOKEN = os.getenv("TOKEN")

logging.basicConfig(level=logging.INFO)

MENU = [
    ["Profil Desa", "Layanan"],
    ["Pengumuman", "Kontak Desa"],
    ["Bantuan"]
]

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    first_name = update.effective_user.first_name
    text = (
        f"Halo {first_name} 👋\n"
        "Selamat datang di Bot Desa Sungai Jalau.\n\n"
        "Silakan pilih menu di bawah ini:"
    )
    await update.message.reply_text(
        text,
        reply_markup=ReplyKeyboardMarkup(MENU, resize_keyboard=True)
    )

async def show_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "Silakan pilih menu:",
        reply_markup=ReplyKeyboardMarkup(MENU, resize_keyboard=True)
    )

async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    msg = update.message.text.lower()

    if "profil" in msg or "desa" in msg or "jalau" in msg:
    await update.message.reply_text(
        "DESA SUNGAI JALAU\n"
        "Desa Sungai Jalau, Kec. Kampar Utara, Kab. Kampar, Riau\n"
        "Desa ini dikenal dengan semangat gotong royong dan kebersamaan warganya."
    )
elif "layanan" in msg or "surat" in msg or "kk" in msg or "ktp" in msg:
    await update.message.reply_text(
        "LAYANAN DESA\n"
        "1. Surat Pengantar KTP\n"
        "2. Surat Pengantar KK\n"
        "3. Surat Keterangan Usaha\n"
        "4. Surat Keterangan Domisili\n"
        "Datang ke Kantor Desa membawa KTP & KK."
    )
elif "pengumuman" in msg or "info" in msg or "berita" in msg:
    await update.message.reply_text(
        "PENGUMUMAN\n"
        "Gotong royong Minggu pagi di Balai Desa.\n"
        "Mohon warga membawa peralatan kebersihan."
    )
elif "kontak" in msg or "nomor" in msg or "hubungi" in msg or "telpon" in msg:
    await update.message.reply_text(
        "KONTAK DESA\n"
        "Kantor Desa: 0822-xxxx-xxxx\n"
        "Email: desasungaijalau@gmail.com"
    )
elif "bantuan" in msg or "help" in msg or "tolong" in msg:
    await update.message.reply_text(
        "BANTUAN\n"
        "Ketik aja: Profil Desa / Layanan / Pengumuman / Kontak Desa"
    )
elif "halo" in msg or "hai" in msg or "bos" in msg or "assalam" in msg:
    await update.message.reply_text(
        "Halo! Ada yang bisa dibantu? Ketik aja mau tanya apa, misal: Profil Desa"
    )
else:
    await update.message.reply_text(
        "Maaf, saya tidak mengerti. Coba ketik: Profil Desa / Layanan / Pengumuman / Kontak Desa"
    )
    
    if msg == "profil desa":
        await update.message.reply_text(
            "🏡 DESA SUNGAI JALAU\n\n"
            "Desa Sungai Jalau, Kec. Kampar Utara, Kab. Kampar, Riau.\n"
            "Desa yang maju, mandiri, dan sejahtera."
        )
    elif msg == "layanan":
        await update.message.reply_text(
            "📋 LAYANAN DESA\n\n"
            "1. Surat Keterangan Domisili\n"
            "2. Surat Keterangan Usaha\n"
            "3. Surat Pengantar KTP / KK\n\n"
            "Silakan datang ke Kantor Desa pada jam kerja."
        )
    elif msg == "pengumuman":
        await update.message.reply_text(
            "📢 PENGUMUMAN\n\n"
            "Belum ada pengumuman terbaru. Silakan cek kembali nanti."
        )
    elif msg == "kontak desa":
        await update.message.reply_text(
            "📞 KONTAK DESA\n\n"
            "Kantor Desa Sungai Jalau\n"
            "Kec. Kampar Utara, Kab. Kampar, Riau"
        )
    elif msg == "bantuan":
        await show_menu(update, context)
    else:
        await update.message.reply_text(
            "Maaf, saya tidak mengerti. Silakan pilih menu di bawah."
        )

def main():
    app = ApplicationBuilder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("menu", show_menu))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    print("Bot berjalan...")
    app.run_polling()

main()
