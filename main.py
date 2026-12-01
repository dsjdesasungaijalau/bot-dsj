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
    elif msg
