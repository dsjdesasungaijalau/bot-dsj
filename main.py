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

if _name_ == "_main_":
    main()
