"""Render Agent Academy's original Turkish silent walkthroughs with Pillow and FFmpeg."""

from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFont

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "materials"
FONT_ROOT = Path("/usr/share/fonts/truetype/dejavu")
WIDTH, HEIGHT = 960, 540
SECONDS_PER_SLIDE = 10
FONT = {
    "label": ImageFont.truetype(FONT_ROOT / "DejaVuSans-Bold.ttf", 18),
    "title": ImageFont.truetype(FONT_ROOT / "DejaVuSans-Bold.ttf", 44),
    "body": ImageFont.truetype(FONT_ROOT / "DejaVuSans.ttf", 28),
    "mono": ImageFont.truetype(FONT_ROOT / "DejaVuSansMono.ttf", 27),
    "footer": ImageFont.truetype(FONT_ROOT / "DejaVuSans.ttf", 17),
}

VIDEOS = [
    (
        "Başlangıç",
        "Sayaç farkını oku ve sına",
        "#cdbdff",
        [
            (
                "Hata nasıl görünür?",
                "Sayaç sıfırdan başlıyor. İlk tıklamada bir artması gerekirken iki artıyor.",
                ["Başlangıç: 0", "İlk tıklama: 2", "Beklenen: 1"],
            ),
            (
                "İsteği daralt",
                "Ajanın değiştireceği davranışı ve koruması gereken özelliği yaz.",
                ["Hedef: Artırma birer birer olsun.", "Sınır: Sıfırlama davranışı kalsın."],
            ),
            (
                "Farkı oku",
                "Eksi satır eski ifadeyi, artı satır yeni ifadeyi gösterir.",
                ["- count += 2", "+ count += 1"],
            ),
            (
                "İki davranışı sına",
                "Sayacı iki kez artır, sonra sıfırla. Gözlediğin değerleri sırayla kaydet.",
                ["Beklenen: 0 → 1 → 2 → 0", "Uygulama: Bu diziyi kendi notuna yaz."],
            ),
        ],
    ),
    (
        "Temel Kullanıcı",
        "Pull request kapsamını incele",
        "#9ee5d9",
        [
            (
                "Görev kapsamını yaz",
                "Dokümantasyondaki kurulum adımı değişecek. Uygulama davranışı korunacak.",
                ["İzin verilen dosya: README.md", "Beklenti: Yeni kurulum adımı"],
            ),
            (
                "Değişen dosyaları gör",
                "Dosya listesi iki değişiklik gösteriyor. Her satırı görev kapsamıyla eşleştir.",
                ["M README.md", "M src/settings.ts"],
            ),
            (
                "Farkı sorgula",
                "README beklenen fark. Ayarlar dosyasının değişmesi için ayrı gerekçe gerekir.",
                ["Kapsama uygun: README.md", "Ayrı inceleme: src/settings.ts"],
            ),
            (
                "İnceleme notu bırak",
                "Kapsam dışı farkı işaretle. Yeniden incelemeden önce hangi kanıtı beklediğini yaz.",
                ["Beklenen: README farkı ve önizleme", "Test sonucu bilinmiyor: Bekliyor"],
            ),
        ],
    ),
    (
        "İleri Kullanıcı",
        "Regresyonu test kanıtıyla yakala",
        "#ffc997",
        [
            (
                "Hatayı yeniden üret",
                "Sepette 40 TL değerindeki üründen iki adet var. İlk gözlemi not et.",
                ["Gözlenen toplam: 40 TL", "Beklenen toplam: 80 TL"],
            ),
            (
                "Nedeni okumaya çalış",
                "Fark, adet değerinin toplam hesabına nasıl katıldığını gösteriyor.",
                ["- toplam = fiyat", "+ toplam = adet * fiyat"],
            ),
            (
                "Önce ve sonra aynı test",
                "Aynı veriyle testi iki sürümde de çalıştır. Hedef hata eski sürümde görünmeli.",
                ["2 × 40 TL → beklenen 80 TL", "Önce: 40 TL  /  Sonra: 80 TL"],
            ),
            (
                "Eski davranışı doğrula",
                "Bir adet ve boş sepet durumunu da sına. Sonucu kanıtıyla birlikte kaydet.",
                ["1 × 40 TL → 40 TL", "0 ürün → 0 TL"],
            ),
        ],
    ),
    (
        "Uzmanlaşma",
        "Yarım kalan güncellemeyi denetle",
        "#b3d7ff",
        [
            (
                "Başlangıç kaydını belirle",
                "Örnek profilde çalışan v1 paketi ve iki kayıt var. Yenileme sonrasında bunları ara.",
                ["Paket: v1 hazır", "Kayıtlar: n1 ve q17"],
            ),
            (
                "İndirmeyi kontrollü kes",
                "v2 hazırlanırken ağ kesiliyor. Çalışan paketin ve kayıtların korunması gerekiyor.",
                ["Durum: v2 eksik", "Beklenti: v1 hâlâ açılır"],
            ),
            (
                "İki kanıtı ayrı kaydet",
                "Ders ekranını yeniden aç. Ardından not ve quiz kayıtlarını kimlikleriyle doğrula.",
                ["Paket kontrolü: v1 açıldı", "Veri kontrolü: n1 ve q17 duruyor"],
            ),
            (
                "Yayın kapısını uygula",
                "Paket veya veri kontrolü başarısızsa yayını durdur. Çalışan sürümü koru.",
                ["Açık koşul: v1 erişimi", "Açık koşul: n1 ve q17 eşleşiyor"],
            ),
        ],
    ),
]


def pixel_lines(text, font, max_width):
    """Wrap rendered text by measured pixels rather than character count."""
    lines = []
    line = ""
    for word in text.split():
        candidate = f"{line} {word}" if line else word
        if line and font.getlength(candidate) > max_width:
            lines.append(line)
            line = word
        else:
            line = candidate
    if line:
        lines.append(line)
    return lines


def render_slide(path, number, level, accent, step, count, slide):
    title, explanation, evidence = slide
    image = Image.new("RGB", (WIDTH, HEIGHT), "#11182e")
    draw = ImageDraw.Draw(image)
    for y in range(HEIGHT):
        draw.line((0, y, WIDTH, y), fill=(17 + y // 90, 24 + y // 100, 46 + y // 45))
    draw.rounded_rectangle((34, 32, 44, 86), radius=5, fill=accent)
    draw.text((58, 41), "AGENT ACADEMY", font=FONT["label"], fill="#f3f0ff")
    draw.text((908, 41), f"Seviye {number} · {level}", font=FONT["label"], fill=accent, anchor="ra")
    draw.text((42, 109), title, font=FONT["title"], fill="#f3f0ff")
    assert FONT["title"].getlength(title) < 875
    copy = pixel_lines(explanation, FONT["body"], 865)
    assert len(copy) <= 2
    for line_number, line in enumerate(copy):
        draw.text((44, 177 + 36 * line_number), line, font=FONT["body"], fill="#dce5fc")
    draw.rounded_rectangle((40, 271, 918, 440), radius=19, fill="#0b1022", outline="#526188", width=2)
    draw.text((64, 291), "ÇALIŞMA ÖRNEĞİ", font=FONT["label"], fill=accent)
    for line_number, line in enumerate(evidence):
        color = "#9ee5d9" if line.startswith("+") else "#ffbfa9" if line.startswith("-") else "#f3f0ff"
        assert FONT["mono"].getlength(line) <= 820
        draw.text((64, 324 + 34 * line_number), line, font=FONT["mono"], fill=color)
    draw.text((44, 470), f"Adım {step} / {count}", font=FONT["footer"], fill="#dce5fc")
    draw.line((44, 510, 916, 510), fill="#526188", width=4)
    draw.line((44, 510, 44 + round(872 * step / count), 510), fill=accent, width=4)
    image.save(path)


def clock(seconds):
    return f"{seconds // 60:02}:{seconds % 60:02}"


def export_text(number, level, video_title, slides):
    intro = [
        f"Agent Academy · Seviye {number} · {level}",
        video_title,
        "Özgün Türkçe sessiz anlatım. Örnekler öğretim amacıyla kurgulanmıştır.",
        "",
    ]
    captions = ["WEBVTT", ""]
    for index, (heading, explanation, evidence) in enumerate(slides, 1):
        start = clock((index - 1) * SECONDS_PER_SLIDE)
        stop = clock(index * SECONDS_PER_SLIDE)
        intro.extend([f"{start}–{stop}  {heading}", explanation, *evidence, ""])
        captions.extend([
            str(index),
            f"00:{start}.000 --> 00:{stop}.000",
            *wrap(explanation, 45),
            "",
        ])
    (OUTPUT / f"seviye-{number}.txt").write_text("\n".join(intro), encoding="utf-8")
    (OUTPUT / f"seviye-{number}.vtt").write_text("\n".join(captions), encoding="utf-8")


def render_video(number, level, title, accent, slides):
    export_text(number, level, title, slides)
    with TemporaryDirectory(prefix="academy-lessons-") as tmp:
        work = Path(tmp)
        sequence = []
        for i, slide in enumerate(slides, 1):
            filename = f"slide-{i}.png"
            render_slide(work / filename, number, level, accent, i, len(slides), slide)
            sequence.extend([f"file '{filename}'", f"duration {SECONDS_PER_SLIDE}"])
        sequence.append(f"file '{filename}'")
        (work / "sequence.txt").write_text("\n".join(sequence) + "\n", encoding="ascii")
        run([
            "ffmpeg", "-hide_banner", "-v", "error", "-y", "-f", "concat",
            "-safe", "1", "-i", str(work / "sequence.txt"),
            "-t", str(len(slides) * SECONDS_PER_SLIDE), "-r", "12", "-an",
            "-c:v", "libx264", "-profile:v", "baseline", "-level:v", "3.1",
            "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "-metadata", f"title={title}",
            "-metadata", "artist=Agent Academy",
            str(OUTPUT / f"seviye-{number}.mp4"),
        ], check=True)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for number, video in enumerate(VIDEOS, 1):
        render_video(number, *video)
