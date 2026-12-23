"""Miku community bot. Set DISCORD_TOKEN (or TOKEN) in your host, then type !setup miku full. Everything else is a / command."""
import asyncio, datetime as dt, io, json, math, os, re
from pathlib import Path
import discord
from discord import app_commands
from discord.ext import commands
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).parent
CFG = ROOT / "config.json"
BANNERS = ROOT / "banners"
REPO = "https://github.com/1we7/miku-repo/releases/latest"
PURPLE, PINK, GREEN, BLUE, ORANGE, RED, GOLD = 0xB0A0F0, 0xF596BE, 0x78DCB4, 0x78BEF0, 0xF5B978, 0xFF8A94, 0xF5D478

intents = discord.Intents.default()
intents.message_content = True
intents.members = True
NO_PING = discord.AllowedMentions.none()

# ---------- storage ----------
def load():
    try:
        return json.loads(CFG.read_text("utf-8"))
    except (OSError, ValueError):
        return {}
DB = load()
def conf(guild):
    c = DB.setdefault(str(guild.id), {})
    for k, v in {"faq": {}, "warns": {}, "ticket_count": 0, "ticket_limit": 1, "version": "2.7.6",
                 "ticket_message": "Need help? Press a button to open a private ticket."}.items():
        c.setdefault(k, v)
    return c
def save():
    tmp = CFG.with_suffix(".tmp")
    tmp.write_text(json.dumps(DB, indent=1), "utf-8")
    tmp.replace(CFG)

# ---------- helpers ----------
def embed(title, text="", color=PURPLE, banner=None):
    e = discord.Embed(title=title, description=text, color=color)
    e.set_footer(text="Miku")
    files = []
    if banner and (BANNERS / f"miku-{banner}.png").exists():
        name = f"miku-{banner}.png"
        files.append(discord.File(BANNERS / name, filename=name))
        e.set_image(url=f"attachment://{name}")
    return e, files
async def send(dest, title, text="", color=PURPLE, banner=None, **kw):
    e, files = embed(title, text, color, banner)
    kw.setdefault("allowed_mentions", NO_PING)
    return await dest.send(embed=e, files=files, **kw)
def channel(guild, key):
    return guild.get_channel(conf(guild).get("channels", {}).get(key, 0))
def is_staff(member):
    role = conf(member.guild).get("staff_role")
    return member.guild_permissions.manage_guild or any(r.id == role for r in member.roles)
def staff():
    async def check(ctx):
        if ctx.guild and is_staff(ctx.author):
            return True
        raise commands.CheckFailure("Staff only.")
    return commands.check(check)
def can_act(ctx, member):
    if member == ctx.author or member == ctx.guild.owner or member.top_role >= ctx.guild.me.top_role:
        raise commands.BadArgument("I can't do that to this member.")
    if ctx.author != ctx.guild.owner and member.top_role >= ctx.author.top_role:
        raise commands.BadArgument("That member's role is not below yours.")

# ---------- welcome card ----------
ASSETS = ROOT / "assets"
def welcome_card(avatar, name, count):
    W, H = 1100, 400
    card = Image.new("RGB", (W, H), (15, 14, 19))
    glow = Image.radial_gradient("L").resize((900, 900)).point(lambda v: max(0, 150 - v))
    card.paste((96, 70, 170), (-230, -250), glow)
    card.paste((60, 44, 110), (560, -150), glow)
    d = ImageDraw.Draw(card)
    pts = [(225 + 165 * (1 + .1 * math.cos(8 * t)) * math.cos(t), 200 + 165 * (1 + .1 * math.cos(8 * t)) * math.sin(t))
           for t in (i * math.tau / 360 for i in range(360))]
    d.polygon(pts, fill=(176, 160, 240))
    face = Image.open(io.BytesIO(avatar)).convert("RGB").resize((250, 250), Image.LANCZOS)
    mask = Image.new("L", (1000, 1000), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, 999, 999), fill=255)
    card.paste(face, (100, 75), mask.resize((250, 250), Image.LANCZOS))
    bold = lambda n: ImageFont.truetype(str(ASSETS / "bold.ttf"), n)
    size = 82
    while size > 36 and bold(size).getlength(name) > 610:
        size -= 2
    d.text((440, 135), "WELCOME", font=bold(36), fill=(176, 160, 240), anchor="ls")
    d.text((436, 230), name, font=bold(size), fill=(244, 243, 248), anchor="ls")
    d.text((440, 295), f"You are member #{count}", font=ImageFont.truetype(str(ASSETS / "regular.ttf"), 34), fill=(184, 180, 200), anchor="ls")
    logo = Image.open(ASSETS / "logo.png").convert("RGBA").resize((110, 110), Image.LANCZOS)
    card.paste((244, 243, 248), (960, 30), logo.getchannel("A"))
    out = io.BytesIO()
    card.save(out, "PNG")
    out.seek(0)
    return out

async def greet(ch, member, text):
    avatar = await member.display_avatar.replace(size=256, static_format="png").read()
    # the card font only covers Latin letters
    name = member.display_name if all(ord(x) < 0x250 for x in member.display_name) else member.name
    png = await asyncio.to_thread(welcome_card, avatar, name, member.guild.member_count)
    e = discord.Embed(description=text.replace("{user}", member.mention).replace("{server}", member.guild.name), color=PURPLE)
    e.set_image(url="attachment://welcome.png")
    await ch.send(content=member.mention, embed=e, file=discord.File(png, "welcome.png"),
                  allowed_mentions=discord.AllowedMentions(everyone=False, roles=False, users=[member]))

# ---------- tickets ----------
def ticket_owner(ch):
    m = re.match(r"miku-ticket:(\d+)", getattr(ch, "topic", None) or "")
    return int(m.group(1)) if m else None

OPENING = set()
async def open_ticket(inter, kind, subject, details):
    guild, user = inter.guild, inter.user
    c = conf(guild)
    await inter.response.defer(ephemeral=True)
    mine = [t for t in guild.text_channels if ticket_owner(t) == user.id]
    if len(mine) >= c["ticket_limit"] or user.id in OPENING:
        where = mine[0].mention if mine else "please wait"
        return await inter.followup.send(f"You already have an open ticket: {where}", ephemeral=True)
    OPENING.add(user.id)
    try:
        over = {guild.default_role: discord.PermissionOverwrite(view_channel=False),
                user: discord.PermissionOverwrite(view_channel=True, send_messages=True, attach_files=True),
                guild.me: discord.PermissionOverwrite(view_channel=True, send_messages=True, manage_channels=True)}
        role = guild.get_role(c.get("staff_role", 0))
        if role:
            over[role] = discord.PermissionOverwrite(view_channel=True, send_messages=True)
        c["ticket_count"] += 1
        save()
        ch = await guild.create_text_channel(f"{kind}-{c['ticket_count']:04d}", category=guild.get_channel(c.get("ticket_category", 0)),
                                             overwrites=over, topic=f"miku-ticket:{user.id}")
        e, files = embed(f"{kind.title()} ticket", f"**{subject}**\n\n{details}", PURPLE, "tickets")
        e.add_field(name="Opened by", value=user.mention)
        await ch.send(content=user.mention + (f" {role.mention}" if role else ""), embed=e, files=files, view=CloseView(),
                      allowed_mentions=discord.AllowedMentions(everyone=False, users=[user], roles=[role] if role else False))
        await inter.followup.send(f"Your ticket is ready: {ch.mention}", ephemeral=True)
    finally:
        OPENING.discard(user.id)

class TicketModal(discord.ui.Modal):
    subject = discord.ui.TextInput(label="Subject", max_length=90)
    details = discord.ui.TextInput(label="Details (Miku and After Effects versions)", style=discord.TextStyle.paragraph, max_length=900)
    def __init__(self, kind):
        super().__init__(title=f"Open a {kind} ticket")
        self.kind = kind
    async def on_submit(self, inter):
        await open_ticket(inter, self.kind, self.subject.value, self.details.value)

class TicketPanel(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)
    @discord.ui.button(label="Help", emoji="🎫", style=discord.ButtonStyle.primary, custom_id="miku:t:help")
    async def help_(self, inter, _):
        await inter.response.send_modal(TicketModal("help"))
    @discord.ui.button(label="Bug", emoji="🐞", style=discord.ButtonStyle.danger, custom_id="miku:t:bug")
    async def bug_(self, inter, _):
        await inter.response.send_modal(TicketModal("bug"))
    @discord.ui.button(label="Other", emoji="💬", style=discord.ButtonStyle.secondary, custom_id="miku:t:other")
    async def other_(self, inter, _):
        await inter.response.send_modal(TicketModal("other"))

async def close_ticket(ch, by):
    lines = [f"[{m.created_at:%Y-%m-%d %H:%M}] {m.author}: {m.clean_content} " + " ".join(a.url for a in m.attachments)
             async for m in ch.history(limit=1000, oldest_first=True)]
    log = channel(ch.guild, "ticket-logs")
    if log:
        e, _ = embed("Ticket closed", f"`{ch.name}` closed by {by.mention}\nOpened by <@{ticket_owner(ch)}>", ORANGE)
        await log.send(embed=e, file=discord.File(io.BytesIO("\n".join(lines).encode()), f"{ch.name}.txt"), allowed_mentions=NO_PING)
    await ch.delete(reason=f"Ticket closed by {by}")

class CloseView(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)
    @discord.ui.button(label="Close ticket", emoji="🔒", style=discord.ButtonStyle.danger, custom_id="miku:close")
    async def close(self, inter, _):
        if inter.user.id != ticket_owner(inter.channel) and not is_staff(inter.user):
            return await inter.response.send_message("Only the author or the staff can close this.", ephemeral=True)
        await inter.response.send_message("Closing in 5 seconds...")
        await asyncio.sleep(5)
        await close_ticket(inter.channel, inter.user)

class RoleView(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)
    @discord.ui.button(label="Update notifications", emoji="🔔", style=discord.ButtonStyle.success, custom_id="miku:r:updates")
    async def updates(self, inter, _):
        role = inter.guild.get_role(conf(inter.guild).get("updates_role", 0))
        if not role:
            return await inter.response.send_message("Run the setup again.", ephemeral=True)
        had = role in inter.user.roles
        await (inter.user.remove_roles(role) if had else inter.user.add_roles(role))
        await inter.response.send_message("Notifications off." if had else "You will be pinged for updates.", ephemeral=True)

class MikuBot(commands.Bot):
    async def setup_hook(self):
        for view in (TicketPanel(), CloseView(), RoleView()):
            self.add_view(view)
        await self.tree.sync()
bot = MikuBot(command_prefix="!", intents=intents, help_command=None, allowed_mentions=NO_PING,
              allowed_contexts=app_commands.AppCommandContext(guild=True, dm_channel=False, private_channel=False))

@bot.check
async def slash_only(ctx):
    # "!" is kept for the setup only
    return ctx.guild is not None and (ctx.interaction is not None or ctx.command.name == "setup")

# ---------- full setup ----------
# name, colour, permissions, shown separately
ROLES = [("Admin", RED, discord.Permissions(administrator=True), True),
         ("Helper", BLUE, discord.Permissions(manage_messages=True, moderate_members=True), True),
         ("Beta tester", GREEN, discord.Permissions.none(), True),
         ("Member", PURPLE, discord.Permissions.none(), False),
         ("Updates", PINK, discord.Permissions.none(), False)]
# category, former names, channels as (key, emoji, mode): read = staff posts, open = everyone, staff = hidden
LAYOUT = [("🏠 START", ["✨ START HERE"], [("honeypot", "🍯", "open"), ("rules", "📜", "read"), ("welcome", "👋", "read"), ("roles", "🎭", "read")]),
          ("📢 NEWS", [], [("announcements", "📢", "read"), ("devlog", "📓", "read"), ("content", "🎬", "read"), ("updates", "🚀", "read"),
                           ("changelog", "📝", "read"), ("git-logs", "💻", "read"), ("status", "🟢", "read")]),
          ("📥 DOWNLOADS", [], [("download", "📥", "read"), ("install-guide", "📖", "read")]),
          ("💬 COMMUNITY", [], [("general", "💬", "open"), ("media", "🖼️", "open"), ("showcase", "✨", "open"), ("presets", "🎨", "open"), ("suggestions", "💡", "open")]),
          ("🛠️ SUPPORT", ["🛠 SUPPORT"], [("faq", "❓", "read"), ("tickets", "🎫", "read"), ("bug-reports", "🐞", "open")]),
          ("🔒 STAFF", [], [("staff-chat", "🔒", "staff"), ("bug-logs", "📟", "staff"), ("ticket-logs", "🗂️", "staff")]),
          ("🎫 OPEN TICKETS", [], [])]
RULES = ["Be respectful. No insults, harassment or hate.", "No spam, ads or self-promo outside #showcase.", "No NSFW content.",
         "No cracked software or pirated plugins.", "One problem per ticket, with your Miku and After Effects versions.", "Follow Discord's Terms of Service."]

async def posted(ch):
    async for m in ch.history(limit=20):
        if m.author == bot.user and m.embeds:
            return True
    return False

async def fill(guild):
    c = conf(guild)
    posts = {
        "welcome": ("Welcome to Miku", "The After Effects panel for editors.\n\n📜 Read the rules\n🔔 Press the button to get update pings\n🎫 Open a ticket if you need help", PURPLE, "welcome", RoleView()),
        "rules": ("Rules", "\n".join(f"**{i}.** {r}" for i, r in enumerate(RULES, 1)), BLUE, "rules", None),
        "announcements": ("Announcements", "News about Miku lands here.", PINK, "announcements", None),
        "updates": ("Updates", "New versions and changelogs land here.", GREEN, "updates", None),
        "download": ("Download Miku", f"[Get the latest version]({REPO})\nUnzip everything, close After Effects, then run `Miku Setup.exe`.", ORANGE, "download", None),
        "general": ("General", "Talk about editing and After Effects.", BLUE, "chat", None),
        "showcase": ("Showcase", "Post the edits you made with Miku.", PURPLE, "showcase", None),
        "suggestions": ("Suggestions", "Use `/suggest your idea` and people will vote.", GOLD, "suggestions", None),
        "bug-reports": ("Bug reports", "Use `/bug what happened`, or report from Settings → System in Miku.", RED, "bug-reports", None),
        "tickets": ("Support tickets", c["ticket_message"], PURPLE, "tickets", TicketPanel()),
        "honeypot": ("🍯 Do not write here", "This channel is a trap for spam bots. **Any message sent here removes you from the server** and deletes your recent messages.", RED, "honeypot", None),
        "roles": ("Roles", "Press the button to turn update pings on or off.", PURPLE, "roles", RoleView()),
        "devlog": ("Devlog", "Behind the scenes of Miku.", PURPLE, "devlog", None),
        "content": ("Content", "New videos and posts.", PINK, "content", None),
        "changelog": ("Changelog", "Every change, version by version.", BLUE, "changelog", None),
        "git-logs": ("Git logs", "Commits from the repository show up here.", BLUE, "git-logs", None),
        "status": ("Status", "What is being worked on.", GREEN, "status", None),
        "install-guide": ("Install guide", "1. Download the zip and extract everything.\n2. Close After Effects.\n3. Run `Miku Setup.exe`.\n4. Open After Effects and open the Miku panel.", ORANGE, "install-guide", None),
        "media": ("Media", "Screenshots, memes and clips.", BLUE, "media", None),
        "presets": ("Presets", "Share your .ffx presets for the Text tab.", GOLD, "presets", None),
        "faq": ("FAQ", "Type `/faq show` to see the answers.", BLUE, "faq", None),
    }
    for key, (title, text, color, banner, view) in posts.items():
        ch = channel(guild, key)
        if ch and not await posted(ch):
            await send(ch, title, text, color, banner, **({"view": view} if view else {}))

@bot.command()
@commands.guild_only()
@commands.has_permissions(administrator=True)
@commands.max_concurrency(1, commands.BucketType.guild)
async def setup(ctx, *, what: str = ""):
    if what.lower() != "miku full":
        return await send(ctx, "Setup", "Type `!setup miku full`.")
    guild, c = ctx.guild, conf(ctx.guild)
    note = await send(ctx, "Setting up Miku...", "Creating roles, channels and messages.")
    roles = {}
    for name, color, perms, hoist in ROLES:
        roles[name] = discord.utils.get(guild.roles, name=name) or await guild.create_role(name=name, colour=color, permissions=perms, hoist=hoist)
    c.update(staff_role=roles["Helper"].id, updates_role=roles["Updates"].id, member_role=roles["Member"].id)
    chans = c.setdefault("channels", {})
    hidden = discord.PermissionOverwrite(view_channel=False)
    team = discord.PermissionOverwrite(view_channel=True, send_messages=True)
    mine = discord.PermissionOverwrite(view_channel=True, send_messages=True, manage_channels=True, embed_links=True, attach_files=True)
    base = {guild.me: mine, roles["Admin"]: team, roles["Helper"]: team}
    overwrites = {"staff": {**base, guild.default_role: hidden}, "open": dict(base),
                  "read": {**base, guild.default_role: discord.PermissionOverwrite(send_messages=False, create_public_threads=False)}}
    old_categories = []
    for position, (cat_name, former, entries) in enumerate(LAYOUT):
        cat = None
        for name in [cat_name, *former]:
            cat = cat or discord.utils.get(guild.categories, name=name)
        over = overwrites["staff" if cat_name.endswith(("STAFF", "TICKETS")) else "open"]
        if cat is None:
            cat = await guild.create_category(cat_name, overwrites=over)
        await cat.edit(name=cat_name, position=position)
        old_categories.append(cat)
        if cat_name.endswith("OPEN TICKETS"):
            c["ticket_category"] = cat.id
        for index, (key, emoji, mode) in enumerate(entries):
            title = f"{emoji}•{key}"
            # reuse what an earlier setup created, under its old name
            ch = guild.get_channel(chans.get(key, 0)) or discord.utils.get(guild.text_channels, name=title)
            if ch is None:
                ch = await guild.create_text_channel(title, category=cat, overwrites=overwrites[mode])
            else:
                await ch.edit(name=title, category=cat, overwrites=overwrites[mode])
            await ch.move(beginning=True, offset=index, category=cat)
            chans[key] = ch.id
    # the old BUGS category is empty once its channel has moved
    leftover = discord.utils.get(guild.categories, name="🐞 BUGS")
    if leftover and not leftover.channels:
        await leftover.delete()
    if c.get("greet_channel") in (None, chans["general"]):
        c["greet_channel"] = chans["welcome"]
    c.setdefault("greet_message", "Welcome {user} to **{server}**!")
    save()
    await fill(guild)
    problems = []
    try:
        # the bot's card replaces Discord's own "joined the server" line
        await guild.edit(system_channel=None)
    except discord.HTTPException:
        problems.append("Turn off Discord's join messages in Server Settings → Engagement.")
    try:
        await ctx.author.add_roles(roles["Admin"])
        for member in guild.members:
            if not member.bot and roles["Member"] not in member.roles:
                await member.add_roles(roles["Member"])
    except discord.HTTPException:
        problems.append("Move my role to the top of the role list, then run the setup again.")
    checks = ("✅ Roles, channels and permissions\n✅ Messages and banners\n✅ Ticket panel\n"
              f"✅ Welcome card in <#{c['greet_channel']}> (try `/testgreet`)\n✅ Honeypot armed in <#{chans['honeypot']}>")
    if problems:
        checks += "\n\n" + "\n".join(f"⚠️ {p}" for p in problems)
    e, _ = embed("Miku is ready ✅", checks + "\n\nMove your bug webhook to the bug-logs channel, then type `/help`.", GREEN)
    await note.edit(embed=e)

# ---------- ticket config ----------
@bot.hybrid_group(fallback="settings")
@staff()
async def ticket(ctx):
    c = conf(ctx.guild)
    await send(ctx, "Ticket settings", f"Staff role: <@&{c.get('staff_role', 0)}>\nOpen tickets per person: **{c['ticket_limit']}**\nPanel text: {c['ticket_message']}\n\n"
               "`/ticket role` · `/ticket limit` · `/ticket message` · `/ticket category` · `/ticket panel` · `/ticket add` · `/ticket remove`")
@ticket.command()
@staff()
@commands.has_permissions(manage_guild=True)
async def role(ctx, role: discord.Role):
    conf(ctx.guild)["staff_role"] = role.id; save()
    await send(ctx, "Staff role updated", role.mention, GREEN)
@ticket.command()
@staff()
@commands.has_permissions(manage_guild=True)
async def limit(ctx, n: commands.Range[int, 1, 5]):
    conf(ctx.guild)["ticket_limit"] = n; save()
    await send(ctx, "Limit updated", str(n), GREEN)
@ticket.command()
@staff()
@commands.has_permissions(manage_guild=True)
async def message(ctx, *, text: str):
    conf(ctx.guild)["ticket_message"] = text[:1000]; save()
    await send(ctx, "Text saved", "Use `/ticket panel` to post the new panel.", GREEN)
@ticket.command()
@staff()
@commands.has_permissions(manage_guild=True)
async def category(ctx, *, cat: discord.CategoryChannel):
    conf(ctx.guild)["ticket_category"] = cat.id; save()
    await send(ctx, "Category updated", cat.name, GREEN)
@ticket.command()
@staff()
async def panel(ctx):
    await send(ctx, "Support tickets", conf(ctx.guild)["ticket_message"], PURPLE, "tickets", view=TicketPanel())
@ticket.command()
@staff()
async def add(ctx, member: discord.Member):
    if not ticket_owner(ctx.channel):
        raise commands.BadArgument("Use this inside a ticket.")
    await ctx.channel.set_permissions(member, view_channel=True, send_messages=True)
    await send(ctx, "Added", member.mention, GREEN)
@ticket.command()
@staff()
async def remove(ctx, member: discord.Member):
    if not ticket_owner(ctx.channel):
        raise commands.BadArgument("Use this inside a ticket.")
    await ctx.channel.set_permissions(member, overwrite=None)
    await send(ctx, "Removed", member.mention, ORANGE)
@bot.hybrid_command()
async def close(ctx):
    owner = ticket_owner(ctx.channel)
    if not owner or (ctx.author.id != owner and not is_staff(ctx.author)):
        raise commands.BadArgument("Use this inside your ticket.")
    await ctx.send("Closing...", ephemeral=True)
    await close_ticket(ctx.channel, ctx.author)

# ---------- news ----------
async def publish(ctx, key, title, text, color, ping=False):
    ch = channel(ctx.guild, key)
    if not ch:
        raise commands.BadArgument("Run !setup miku full first.")
    await ctx.defer(ephemeral=True)
    role = ctx.guild.get_role(conf(ctx.guild).get("updates_role", 0)) if ping else None
    await send(ch, title, text, color, key, content=role.mention if role else None,
               allowed_mentions=discord.AllowedMentions(everyone=False, users=False, roles=[role] if role else False))
    await ctx.send("Done ✅", ephemeral=True)
@bot.hybrid_command()
@staff()
async def announce(ctx, *, text: str):
    await publish(ctx, "announcements", "Announcement", text, PINK)
@bot.hybrid_command()
@staff()
async def update(ctx, version: str, *, changes: str):
    conf(ctx.guild)["version"] = version[:20]; save()
    await publish(ctx, "updates", f"Miku {version[:20]} is out 🚀", f"{changes}\n\n[Download]({REPO})", GREEN, ping=True)
    log = channel(ctx.guild, "changelog")
    if log:
        await send(log, f"Miku {version[:20]}", changes, BLUE, "changelog")
@bot.hybrid_command()
@staff()
async def devlog(ctx, *, text: str):
    await publish(ctx, "devlog", "📓 Devlog", text, PURPLE)
@bot.hybrid_command()
@staff()
async def status(ctx, *, text: str):
    await publish(ctx, "status", "🟢 Status", text, GREEN)
@bot.hybrid_command(name="embed")
@staff()
async def embed_(ctx, *, text: str):
    title, _, body = text.partition("|")
    await send(ctx.channel, title.strip()[:250], body.strip())
    await ctx.send("Posted ✅", ephemeral=True)

# ---------- community ----------
@bot.hybrid_command()
@commands.cooldown(1, 60, commands.BucketType.user)
async def suggest(ctx, *, idea: str):
    ch = channel(ctx.guild, "suggestions") or ctx.channel
    await ctx.defer(ephemeral=True)
    m = await send(ch, "💡 Suggestion", f"{idea[:1500]}\n\n— {ctx.author.mention}", GOLD)
    await m.add_reaction("👍"); await m.add_reaction("👎")
    await ctx.send(f"Posted in {ch.mention} ✅", ephemeral=True)
@bot.hybrid_command()
@commands.cooldown(1, 60, commands.BucketType.user)
async def bug(ctx, *, text: str):
    ch = channel(ctx.guild, "bug-logs")
    if not ch:
        raise commands.BadArgument("Run !setup miku full first.")
    await send(ch, "🐞 Bug from Discord", f"{text[:1500]}\n\n— {ctx.author.mention} in {ctx.channel.mention}", RED)
    await ctx.send("Done ✅", ephemeral=True)
@bot.hybrid_command()
async def poll(ctx, *, question: str):
    parts = [p.strip() for p in question.split("|") if p.strip()]
    if not parts:
        raise commands.BadArgument("/poll Question | choice 1 | choice 2")
    marks = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"][:len(parts) - 1] or ["👍", "👎"]
    body = "\n".join(f"{m} {p}" for m, p in zip(marks, parts[1:]))
    msg = await send(ctx, f"📊 {parts[0][:240]}", body, BLUE)
    for m in marks:
        await msg.add_reaction(m)
@bot.hybrid_command()
async def download(ctx):
    await send(ctx, "Download Miku", f"[Latest version]({REPO})", ORANGE, "download")
@bot.hybrid_command()
async def version(ctx):
    await send(ctx, "Current version", f"**Miku {conf(ctx.guild)['version']}**", GREEN)
@bot.hybrid_group(fallback="show")
async def faq(ctx, *, name: str = ""):
    data = conf(ctx.guild)["faq"]
    if name.lower() in data:
        return await send(ctx, name, data[name.lower()], BLUE)
    await send(ctx, "FAQ", "\n".join(f"• `/faq {k}`" for k in data) or "Nothing yet. Staff: `/faq add name answer`", BLUE)
@faq.command(name="add")
@staff()
async def faq_add(ctx, name: str, *, answer: str):
    data = conf(ctx.guild)["faq"]
    if len(data) >= 40:
        raise commands.BadArgument("The FAQ is full (40).")
    data[name.lower()[:40]] = answer[:1500]; save()
    await ctx.send("Done ✅", ephemeral=True)
@faq.command(name="del")
@staff()
async def faq_del(ctx, name: str):
    conf(ctx.guild)["faq"].pop(name.lower(), None); save()
    await ctx.send("Done ✅", ephemeral=True)

# ---------- moderation ----------
@bot.hybrid_command()
@staff()
async def clear(ctx, n: commands.Range[int, 1, 100]):
    await ctx.defer(ephemeral=True)
    done = await ctx.channel.purge(limit=n)
    await ctx.send(f"{len(done)} message(s) deleted.", ephemeral=True)
@bot.hybrid_command()
@staff()
async def slowmode(ctx, seconds: commands.Range[int, 0, 21600]):
    await ctx.channel.edit(slowmode_delay=seconds)
    await send(ctx, "Slowmode", f"{seconds} s", ORANGE)
async def set_lock(ctx, locked):
    over = ctx.channel.overwrites_for(ctx.guild.default_role)
    over.send_messages = False if locked else None
    await ctx.channel.set_permissions(ctx.guild.default_role, overwrite=over)
    await send(ctx, "🔒 Channel locked" if locked else "🔓 Channel unlocked", color=ORANGE)
@bot.hybrid_command()
@staff()
async def lock(ctx):
    await set_lock(ctx, True)
@bot.hybrid_command()
@staff()
async def unlock(ctx):
    await set_lock(ctx, False)
@bot.hybrid_command()
@staff()
async def warn(ctx, member: discord.Member, *, reason: str = "No reason"):
    can_act(ctx, member)
    w = conf(ctx.guild)["warns"].setdefault(str(member.id), [])
    w.append(reason[:200]); save()
    await send(ctx, "⚠️ Warning", f"{member.mention}: {reason[:200]}\nTotal: **{len(w)}**", ORANGE)
@bot.hybrid_command()
@staff()
async def warns(ctx, member: discord.Member):
    w = conf(ctx.guild)["warns"].get(str(member.id), [])
    await send(ctx, f"Warnings of {member.display_name}", "\n".join(f"{i}. {r}" for i, r in enumerate(w[-15:], 1)) or "None", ORANGE)
@bot.hybrid_command()
@staff()
async def unwarn(ctx, member: discord.Member):
    conf(ctx.guild)["warns"].pop(str(member.id), None); save()
    await ctx.send("Done ✅", ephemeral=True)
@bot.hybrid_command()
@commands.has_permissions(moderate_members=True)
async def mute(ctx, member: discord.Member, minutes: commands.Range[int, 1, 40320], *, reason: str = "No reason"):
    can_act(ctx, member)
    await member.timeout(dt.timedelta(minutes=minutes), reason=reason)
    await send(ctx, "🔇 Muted", f"{member.mention} for {minutes} min\n{reason[:200]}", ORANGE)
@bot.hybrid_command()
@commands.has_permissions(moderate_members=True)
async def unmute(ctx, member: discord.Member):
    can_act(ctx, member)
    await member.timeout(None, reason=f"Unmuted by {ctx.author}")
    await send(ctx, "🔊 Unmuted", member.mention, GREEN)
@bot.hybrid_command()
@commands.has_permissions(kick_members=True)
async def kick(ctx, member: discord.Member, *, reason: str = "No reason"):
    can_act(ctx, member)
    await member.kick(reason=reason)
    await send(ctx, "👢 Kicked", f"{member} (ID `{member.id}`)\n{reason[:200]}", ORANGE)
def parse_id(text):
    m = re.fullmatch(r"\s*(?:<@!?)?(\d{15,21})>?\s*", text)
    if not m:
        raise commands.BadArgument("Give me the user ID.")
    return discord.Object(id=int(m.group(1)))
@bot.hybrid_command()
@commands.has_permissions(kick_members=True)
async def unkick(ctx, user_id: str):
    """A kick cannot be undone, so this creates a one-use invite to send back."""
    target = parse_id(user_id)
    await ctx.defer(ephemeral=True)
    invite = await (channel(ctx.guild, "welcome") or ctx.channel).create_invite(max_uses=1, max_age=86400, unique=True)
    try:
        user = await bot.fetch_user(target.id)
        await user.send(f"You can rejoin **{ctx.guild.name}**: {invite.url}")
        note = "I sent it to them by DM."
    except discord.HTTPException:
        note = "I could not DM them, send it yourself."
    await ctx.send(f"One-use invite (24 h): {invite.url}\n{note}", ephemeral=True)
@bot.hybrid_command()
@commands.has_permissions(ban_members=True)
async def ban(ctx, member: discord.Member, *, reason: str = "No reason"):
    can_act(ctx, member)
    await member.ban(reason=reason)
    await send(ctx, "🔨 Banned", f"{member} (ID `{member.id}`)\n{reason[:200]}", RED)
@bot.hybrid_command()
@commands.has_permissions(ban_members=True)
async def unban(ctx, user_id: str):
    target = parse_id(user_id)
    try:
        await ctx.guild.unban(target, reason=f"Unbanned by {ctx.author}")
    except discord.NotFound:
        raise commands.BadArgument("This user is not banned.")
    await send(ctx, "✅ Unbanned", f"<@{target.id}>", GREEN)

# ---------- greet ----------
@bot.hybrid_group(name="greet", fallback="setup")
@commands.has_permissions(manage_guild=True)
async def greet_cmd(ctx, channel: discord.TextChannel, *, message: str = "Welcome {user} to **{server}**!"):
    """Choose where new members are greeted. {user} and {server} work in the message."""
    conf(ctx.guild).update(greet_channel=channel.id, greet_message=message[:500]); save()
    await send(ctx, "Greet ready", f"New members will be greeted in {channel.mention}. Try `/greet test`.", GREEN)
@greet_cmd.command(name="test")
@commands.has_permissions(manage_guild=True)
async def greet_test(ctx):
    c = conf(ctx.guild)
    ch = ctx.guild.get_channel(c.get("greet_channel", 0))
    if not ch:
        raise commands.BadArgument("Use /greet setup first.")
    await ctx.defer(ephemeral=True)
    await greet(ch, ctx.author, c["greet_message"])
    await ctx.send(f"Sent in {ch.mention}", ephemeral=True)
@greet_cmd.command(name="off")
@commands.has_permissions(manage_guild=True)
async def greet_off(ctx):
    conf(ctx.guild)["greet_channel"] = 0; save()
    await send(ctx, "Greet disabled", color=ORANGE)

# ---------- info ----------
@bot.hybrid_command()
async def ping(ctx):
    await send(ctx, "🏓 Pong", f"{round(bot.latency * 1000)} ms")
@bot.hybrid_command()
async def serverinfo(ctx):
    g = ctx.guild
    await send(ctx, g.name, f"Members: **{g.member_count}**\nChannels: **{len(g.channels)}**\nCreated: {discord.utils.format_dt(g.created_at, 'D')}")
@bot.hybrid_command()
async def userinfo(ctx, member: discord.Member = None):
    m = member or ctx.author
    await send(ctx, m.display_name, f"Joined: {discord.utils.format_dt(m.joined_at, 'D')}\nTop role: {m.top_role.mention}")
@bot.hybrid_command(name="help")
async def help_cmd(ctx):
    e, files = embed("Miku commands", "", PURPLE, "welcome")
    e.add_field(name="Everyone", value="`/download` `/version` `/faq show` `/suggest` `/bug` `/poll` `/close` `/ping` `/serverinfo` `/userinfo`", inline=False)
    e.add_field(name="Tickets (staff)", value="`/ticket settings` `role` `limit` `message` `category` `panel` `add` `remove`", inline=False)
    e.add_field(name="News (staff)", value="`/announce` `/devlog` `/status` `/update` `/embed` `/faq add` `/faq del`", inline=False)
    e.add_field(name="Moderation", value="`/mute` `/unmute` `/kick` `/unkick` `/ban` `/unban` `/warn` `/warns` `/unwarn` `/clear` `/slowmode` `/lock` `/unlock`", inline=False)
    e.add_field(name="Welcome", value="`/testgreet` `/greet setup` `/greet test` `/greet off`", inline=False)
    e.add_field(name="Admin", value="`!setup miku full`", inline=False)
    await ctx.send(embed=e, files=files)

@bot.hybrid_command()
@commands.has_permissions(manage_guild=True)
async def testgreet(ctx):
    """Send the welcome card with your own name and picture."""
    c = conf(ctx.guild)
    ch = ctx.guild.get_channel(c.get("greet_channel", 0)) or ctx.channel
    await ctx.defer(ephemeral=True)
    await greet(ch, ctx.author, c.get("greet_message", "Welcome {user} to **{server}**!"))
    await ctx.send(f"Sent in {ch.mention}", ephemeral=True)

# ---------- events ----------
@bot.listen("on_message")
async def honeypot(message):
    guild, author = message.guild, message.author
    if not guild or author.bot or not isinstance(author, discord.Member):
        return
    if message.channel.id != conf(guild).get("channels", {}).get("honeypot") or is_staff(author):
        return
    try:
        # softban: removes recent messages, the person can come back with an invite
        await guild.ban(author, delete_message_seconds=3600, reason="Honeypot")
        await guild.unban(author, reason="Honeypot softban")
    except discord.HTTPException as error:
        return print("Honeypot failed:", repr(error))
    log = channel(guild, "staff-chat")
    if log:
        await send(log, "🍯 Honeypot", f"{author} (ID `{author.id}`) was removed.", RED)

@bot.event
async def on_member_join(member):
    role = member.guild.get_role(conf(member.guild).get("member_role", 0))
    if role:
        await member.add_roles(role)
    c = conf(member.guild)
    ch = member.guild.get_channel(c.get("greet_channel", 0))
    if ch and not member.bot:
        await greet(ch, member, c["greet_message"])

@bot.event
async def on_command_error(ctx, error):
    if isinstance(error, commands.CommandNotFound):
        return
    original = getattr(error, "original", None)
    original = getattr(original, "original", original)
    if ctx.interaction is None and isinstance(error, commands.CheckFailure) and ctx.command.name != "setup":
        return
    if isinstance(original, commands.CommandError):
        text = str(original)
    elif original is not None:
        print("Command error:", repr(original))
        text = "Something failed. Check that my role has Administrator and is high in the role list."
    else:
        text = str(error)
    await send(ctx, "Oops", text[:500], RED, **({"ephemeral": True} if ctx.interaction else {}))

@bot.event
async def on_ready():
    print(f"Miku bot connected as {bot.user}")
    await bot.change_presence(activity=discord.Game("/help · Miku"))

def find_token():
    """Environment variables first, then a .env or token.txt file next to bot.py."""
    values = dict(os.environ)
    for name in (".env", "token.txt"):
        try:
            lines = (ROOT / name).read_text("utf-8-sig").splitlines()
        except OSError:
            continue
        for line in lines:
            key, sep, value = line.partition("=")
            if not sep:
                key, value = "DISCORD_TOKEN", line
            if value.strip():
                values.setdefault(key.strip(), value.strip())
    for key in ("DISCORD_TOKEN", "TOKEN", "BOT_TOKEN", "DISCORD_BOT_TOKEN"):
        token = values.get(key, "").strip().strip("\"'")
        if token:
            return token
    # hosts name their token field in their own way: recognise a Discord token by its shape
    for value in values.values():
        value = value.strip().strip("\"'")
        if re.fullmatch(r"[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6,7}\.[A-Za-z0-9_-]{27,}", value):
            return value
    # only the names are printed, never the values
    seen = [k for k in values if "TOKEN" in k.upper()]
    print("Token variables found:", ", ".join(seen) or "none")
    return None

if __name__ == "__main__":
    token = find_token()
    if not token:
        raise SystemExit("No token: create a file named token.txt next to bot.py and paste the token inside.")
    bot.run(token)
