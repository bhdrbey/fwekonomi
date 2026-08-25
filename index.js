const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActivityType,
  Events
} = require('discord.js');
const express = require('express');
const fs = require('fs');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMembers
  ]
});

// --- UPTIME SERVER ---
const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Bot 7/24 Aktif!'));
app.listen(PORT, () => console.log(`[HTTP] ${PORT} portunda dinleniyor.`));

// --- VERİTABANI YÖNETİMİ ---
const DB_FILE = './db.json';
let db = {
  users: {},
  treasury: 0,
  dailyCooldowns: {},
  activeTempRoles: []
};

function loadDB() {
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
      console.error('DB okuma hatası:', e);
    }
  }
}

function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function getBalance(userId) {
  return db.users[userId] || 0;
}

function addBalance(userId, amount) {
  db.users[userId] = (db.users[userId] || 0) + amount;
  saveDB();
}

function removeBalance(userId, amount) {
  db.users[userId] = Math.max(0, (db.users[userId] || 0) - amount);
  saveDB();
}

// Kurucu Bildirim Fonksiyonu
async function notifyFounder(guild, messageText) {
  const founderId = process.env.ADMIN_ID;
  if (founderId) {
    const founder = await client.users.fetch(founderId).catch(() => null);
    if (founder) {
      founder.send(`🔔 **[Mağaza İşlemi Bildirimi]**\n${messageText}`).catch(() => {});
    }
  }
}

// --- BOT HAZIR OLDUĞUNDA ---
client.once(Events.ClientReady, () => {
  console.log(`[BOT] ${client.user.tag} aktif!`);
  loadDB();

  client.user.setPresence({
    activities: [{ name: '💎 FemdomWorld 💎 Geliştiriyor', type: ActivityType.Custom }],
    status: 'online'
  });

  // Her 1 dakikada bir süresi dolan rolleri kontrol et ve sil
  setInterval(checkTempRoles, 60000);
});

// --- DAKİKA BAŞI SES EKONOMİSİ ---
setInterval(() => {
  client.guilds.cache.forEach(guild => {
    guild.members.cache.forEach(member => {
      if (member.voice.channel && !member.user.bot) {
        addBalance(member.id, 7);
      }
    });
  });
}, 60000);

// --- BOOST ALGILAMA ---
client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
  const oldStatus = oldMember.premiumSince;
  const newStatus = newMember.premiumSince;
  if (!oldStatus && newStatus) {
    addBalance(newMember.id, 1500);
    newMember.send('💎 Sunucuya basılan her 1 Boost için **1.500 🪙 FW Dinarı** kazandın!').catch(() => {});
  }
});

// Rol Veri Haritası (Süre ve Fiyatlar)
const ROLE_CONFIG = {
  'role_1355613106285449266': { name: '💮╏F E M D O M', prices: { 3: 3000, 7: 7000, 30: 30000 } },
  'role_1505236033623687300': { name: '🌑╏W O R L D', prices: { 3: 2000, 7: 5000, 30: 25000 } },
  'role_1357628636639006740': { name: '☁️​ ✘ That\'s incredible', prices: { 3: 1500, 7: 3000, 30: 20000 } },
  'role_1357628476202422344': { name: '🌸​ ✘ Spectacular', prices: { 3: 1250, 7: 2500, 30: 12500 } },
  'role_1357628203073540187': { name: '❄️​ ✘ Excellent', prices: { 3: 1000, 7: 2000, 30: 10000 } }
};

// --- KOMUT VE MESAJ DİNLEYİCİSİ ---
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  addBalance(message.author.id, 4);

  const content = message.content.trim();
  const args = content.split(/\s+/);
  const command = args[0].toLowerCase();
  const isFounder = message.member.roles.cache.has(process.env.FOUNDER_ROLE_ID) || message.author.id === process.env.ADMIN_ID;

  // --- YARDIM KOMUTU ---
  if (['.help', '.yardım', '.yardim'].includes(command)) {
    const embed = new EmbedBuilder()
      .setTitle('💎 FemdomWorld Economy - Bot Komutları')
      .setDescription('Sunucudaki tüm ekonomi ve mağaza komutları aşağıda listelenmiştir:')
      .addFields(
        {
          name: '💰 Ekonomi Komutları',
          value: 
            '` .cüzdan ` / ` .cüzdanım ` - Cüzdanınızdaki FW Dinarı bakiyesini gösterir.\n' +
            '` .aktar @user/ID miktar ` - Hesabınızdan başka bir üyeye FW Dinarı aktarır.\n' +
            '` .günlüködül ` - Her 24 saatte bir 5 kutudan birini seçerek rastgele 🪙 Dinar kazandırır.\n' +
            '` .sıralama ` - Sunucudaki en zengin 10 kişiyi listeler.'
        },
        {
          name: '🛒 Mağaza & Eğlence',
          value: 
            '` .mağaza ` / ` .market ` - Rol ve özel oda/rol satın alabileceğiniz mağazayı açar.\n' +
            '` .kumar miktar ` - Bakiye ikiye katlama / kaybetme şansı sunan kutu oyununu başlatır.'
        },
        {
          name: '🏛️ Devlet & Hazine Komutları',
          value: 
            '` .devlethazinesi ` - Kumarda kaybedilen paralardan oluşan devlet kasasını gösterir.\n' +
            '` .hazinedenaktar @user/ID miktar ` - *(Sadece Kurucu)* Hazineden belirtilen kullanıcıya para aktarır.\n' +
            '` .paraver @user/ID miktar ` - *(Sadece Kurucu)* Belirtilen kullanıcıya sıfırdan para ekler.'
        }
      )
      .setColor('#2b2d31')
      .setThumbnail(message.guild.iconURL({ dynamic: true }))
      .setFooter({ text: 'FemdomWorld Economy • Tümüyle Aktif', iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  }

  // --- CÜZDAN ---
  if (['.cüzdan', '.cüzdanım', '.cuzdan', '.cuzdanim'].includes(command)) {
    const bal = getBalance(message.author.id);
    const embed = new EmbedBuilder()
      .setTitle('💎 Cüzdan Bilgisi')
      .setDescription(`Merhaba **${message.author.username}**,\n\nMevcut Bakiyen: **${bal.toLocaleString()} 🪙 FW Dinarı**`)
      .setColor('#2b2d31')
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }

  // --- MAĞAZA ---
  if (['.market', '.mağaza', '.magaza'].includes(command)) {
    const bannerUrl = 'https://i.imgur.com/nPRNWPp.png';

    const embed = new EmbedBuilder()
      .setTitle('💎 FemdomWorld Mağazası')
      .setDescription('Aşağıdaki seçim menüsünü kullanarak satın almak istediğiniz rol veya özel alanı seçin.\n\n*Satın alınan tüm rol ve özel odalar belirlenen sürenin sonunda otomatik olarak sona erer.*')
      .setImage(bannerUrl)
      .setColor('#2b2d31');

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('market_menu')
      .setPlaceholder('Satın Alınacak Rolü / İzni Seçin')
      .addOptions([
        { label: '💮╏F E M D O M', value: 'role_1355613106285449266', description: '3G: 3.000 | 7G: 7.000 | 30G: 30.000 🪙 Dinar' },
        { label: '🌑╏W O R L D', value: 'role_1505236033623687300', description: '3G: 2.000 | 7G: 5.000 | 30G: 25.000 🪙 Dinar' },
        { label: '☁️​ ✘ That\'s incredible', value: 'role_1357628636639006740', description: '3G: 1.500 | 7G: 3.000 | 30G: 20.000 🪙 Dinar' },
        { label: '🌸​ ✘ Spectacular', value: 'role_1357628476202422344', description: '3G: 1.250 | 7G: 2.500 | 30G: 12.500 🪙 Dinar' },
        { label: '❄️​ ✘ Excellent', value: 'role_1357628203073540187', description: '3G: 1.000 | 7G: 2.000 | 30G: 10.000 🪙 Dinar' },
        { label: '🔊 Kendi Adına Özel Oda Oluşturma', value: 'custom_room_select', description: '3G: 1.000 | 7G: 2.500 | 30G: 8.000 🪙 Dinar' },
        { label: '🏷️ Kendi Adına Özel Rol Oluşturma', value: 'custom_role_select', description: '3G: 1.000 | 7G: 2.500 | 30G: 8.000 🪙 Dinar' }
      ]);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    return message.reply({ embeds: [embed], components: [row] });
  }

  // --- KUMAR ---
  if (command === '.kumar') {
    const bet = parseInt(args[1]);
    if (isNaN(bet) || bet <= 0) return message.reply('❌ Lütfen geçerli bir miktar girin! Örn: `.kumar 5000`');
    if (getBalance(message.author.id) < bet) return message.reply('❌ Yetersiz bakiye!');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`gamble_1_${bet}`).setLabel('Kutu 1 📦').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`gamble_2_${bet}`).setLabel('Kutu 2 📦').setStyle(ButtonStyle.Primary)
    );

    const embed = new EmbedBuilder()
      .setTitle('🎲 Kumar Oyunu')
      .setDescription(`**${bet.toLocaleString()} 🪙 FW Dinarı** ortaya koydun!\nBir kutu seç: Birinde 💎 (2x Bakiye), diğerinde 💀 (0 Bakiye) var.`)
      .setColor('#2b2d31');

    return message.reply({ embeds: [embed], components: [row] });
  }

  // --- AKTARIM ---
  if (command === '.aktar') {
    const target = message.mentions.members.first() || await message.guild.members.fetch(args[1]).catch(() => null);
    const amount = parseInt(args[2]);

    if (!target || isNaN(amount) || amount <= 0) return message.reply('❌ Kullanım: `.aktar @user/ID miktar`');
    if (target.id === message.author.id) return message.reply('❌ Kendinize para aktaramazsınız!');
    if (getBalance(message.author.id) < amount) return message.reply('❌ Cüzdanınızda yeterli bakiye yok!');

    removeBalance(message.author.id, amount);
    addBalance(target.id, amount);
    return message.reply(`✅ ${message.author} hesabı, ${target} hesabına **${amount.toLocaleString()} 🪙 FW Dinarı** aktardı.`);
  }

  // --- DEVLET HAZİNESİ ---
  if (command === '.devlethazinesi') {
    const embed = new EmbedBuilder()
      .setTitle('🏛️ Devlet Hazinesi')
      .setDescription(`Kumarda kaybedilen paralardan biriken toplam hazine bakiyesi:\n\n**${db.treasury.toLocaleString()} 🪙 FW Dinarı**`)
      .setColor('#2b2d31');
    return message.reply({ embeds: [embed] });
  }

  // --- HAZİNEDEN AKTAR ---
  if (command === '.hazinedenaktar') {
    if (!isFounder) return message.reply('❌ Bu komutu sadece Kurucu kullanabilir!');

    const target = message.mentions.members.first() || await message.guild.members.fetch(args[1]).catch(() => null);
    const amount = parseInt(args[2]);

    if (!target || isNaN(amount) || amount <= 0) return message.reply('❌ Kullanım: `.hazinedenaktar @user/ID miktar`');
    if (db.treasury < amount) return message.reply('❌ Hazinede bu kadar para yok!');

    db.treasury -= amount;
    addBalance(target.id, amount);
    return message.reply(`✅ Hazineden **${amount.toLocaleString()} 🪙 FW Dinarı**, ${target} hesabına aktarıldı.`);
  }

  // --- PARAVER ---
  if (['.paraver', '.ekle', '.paraekle'].includes(command)) {
    if (!isFounder) return message.reply('❌ Bu komutu sadece Kurucu kullanabilir!');

    const target = message.mentions.members.first() || await message.guild.members.fetch(args[1]).catch(() => null);
    const amount = parseInt(args[2]);

    if (!target || isNaN(amount)) return message.reply('❌ Kullanım: `.paraver @user/ID miktar`');

    addBalance(target.id, amount);
    return message.reply(`✅ ${target} kullanıcısına **${amount.toLocaleString()} 🪙 FW Dinarı** eklendi.`);
  }

  // --- GÜNLÜK ÖDÜL ---
  if (['.günlüködül', '.gunlukodul'].includes(command)) {
    const now = Date.now();
    const cooldown = db.dailyCooldowns[message.author.id] || 0;
    if (now - cooldown < 86400000) {
      const remainingHours = Math.ceil((86400000 - (now - cooldown)) / (1000 * 60 * 60));
      return message.reply(`❌ Günlük ödülünü zaten aldın! **${remainingHours} saat** sonra tekrar dene.`);
    }

    const rewards = [50, 100, 150, 200, 250].sort(() => Math.random() - 0.5);
    const row = new ActionRowBuilder();

    for (let i = 0; i < 5; i++) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`daily_${i}_${rewards[i]}`)
          .setLabel(`Kutu ${i + 1} 🎁`)
          .setStyle(ButtonStyle.Success)
      );
    }

    const embed = new EmbedBuilder()
      .setTitle('🎁 Günlük Ödül')
      .setDescription('Aşağıdaki 5 kutudan birini seç! İçinde şansına göre 50 - 250 🪙 FW Dinarı var.')
      .setColor('#2b2d31');

    return message.reply({ embeds: [embed], components: [row] });
  }

  // --- SIRALAMA ---
  if (['.sıralama', '.siralama'].includes(command)) {
    const sorted = Object.entries(db.users)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);

    let desc = '';
    for (let i = 0; i < sorted.length; i++) {
      const user = await client.users.fetch(sorted[i][0]).catch(() => ({ username: 'Bilinmeyen' }));
      desc += `**${i + 1}.** ${user.username} - **${sorted[i][1].toLocaleString()} 🪙 FW Dinarı**\n`;
    }

    const embed = new EmbedBuilder()
      .setTitle('🏆 En Zenginler Sıralaması')
      .setDescription(desc || 'Henüz kayıtlı bakiye yok.')
      .setColor('#2b2d31');

    return message.reply({ embeds: [embed] });
  }
});

// --- ETKİLEŞİM DİNLEYİCİSİ ---
client.on(Events.InteractionCreate, async (interaction) => {
  
  // MODAL GÖNDERİMLERİ (ÖZEL ODA VEYA ÖZEL ROL)
  if (interaction.isModalSubmit()) {
    
    // ÖZEL ODA TALEBİ FORMU
    if (interaction.customId.startsWith('modal_room_')) {
      const durationDays = parseInt(interaction.customId.replace('modal_room_', ''));
      const roomName = interaction.fields.getTextInputValue('room_name_input');

      let cost = 1000;
      if (durationDays === 7) cost = 2500;
      if (durationDays === 30) cost = 8000;

      if (getBalance(interaction.user.id) < cost) {
        return interaction.reply({ content: `❌ Yetersiz bakiye! (Gereken: ${cost.toLocaleString()} 🪙 FW Dinarı)`, ephemeral: true });
      }

      removeBalance(interaction.user.id, cost);

      notifyFounder(
        interaction.guild,
        `🔊 **Özel Oda Satın Alımı! (${durationDays} Günlük)**\n` +
        `👤 **Kullanıcı:** <@${interaction.user.id}> (${interaction.user.tag})\n` +
        `🔊 **İstenen Oda Adı:** \`${roomName}\`\n` +
        `💰 **Düşülen Ücret:** ${cost.toLocaleString()} 🪙 FW Dinarı`
      );

      return interaction.reply({
        content: `✅ Özel Oda talebiniz Kurucuya iletildi!\n\n**Talep Detayları:**\n• **Süre:** ${durationDays} Gün\n• **Oda Adı:** ${roomName}\n\n*Bakiyenizden ${cost.toLocaleString()} 🪙 FW Dinarı düşüldü.*`,
        ephemeral: true
      });
    }

    // ÖZEL ROL TALEBİ FORMU
    if (interaction.customId.startsWith('modal_role_')) {
      const durationDays = parseInt(interaction.customId.replace('modal_role_', ''));
      const roleName = interaction.fields.getTextInputValue('role_name_input');
      const roleColor = interaction.fields.getTextInputValue('role_color_input') || 'Belirtilmedi';

      let cost = 1000;
      if (durationDays === 7) cost = 2500;
      if (durationDays === 30) cost = 8000;

      if (getBalance(interaction.user.id) < cost) {
        return interaction.reply({ content: `❌ Yetersiz bakiye! (Gereken: ${cost.toLocaleString()} 🪙 FW Dinarı)`, ephemeral: true });
      }

      removeBalance(interaction.user.id, cost);

      notifyFounder(
        interaction.guild,
        `🏷️ **Özel Rol Satın Alımı! (${durationDays} Günlük)**\n` +
        `👤 **Kullanıcı:** <@${interaction.user.id}> (${interaction.user.tag})\n` +
        `🏷️ **İstenen Rol Adı:** \`${roleName}\`\n` +
        `🎨 **İstenen Rol Rengi/Kodu:** \`${roleColor}\`\n` +
        `💰 **Düşülen Ücret:** ${cost.toLocaleString()} 🪙 FW Dinarı`
      );

      return interaction.reply({
        content: `✅ Özel Rol talebiniz Kurucuya iletildi!\n\n**Talep Detayları:**\n• **Süre:** ${durationDays} Gün\n• **Rol Adı:** ${roleName}\n• **Rol Rengi:** ${roleColor}\n\n*Bakiyenizden ${cost.toLocaleString()} 🪙 FW Dinarı düşüldü.*`,
        ephemeral: true
      });
    }
  }

  // BUTON ETKİLEŞİMLERİ
  if (interaction.isButton()) {
    const [type, id, val] = interaction.customId.split('_');

    // KUMAR BUTONU
    if (type === 'gamble') {
      const bet = parseInt(val);
      if (getBalance(interaction.user.id) < bet) {
        return interaction.reply({ content: '❌ Yetersiz bakiye!', ephemeral: true });
      }

      removeBalance(interaction.user.id, bet);

      const win = Math.random() < 0.5;
      if (win) {
        const prize = bet * 2;
        addBalance(interaction.user.id, prize);
        await interaction.update({
          content: `🎉 **Tebrikler ${interaction.user}!** 💎 Elmas çıktı! **${prize.toLocaleString()} 🪙 FW Dinarı** kazandın!`,
          embeds: [],
          components: []
        });
      } else {
        db.treasury += bet;
        saveDB();
        await interaction.update({
          content: `💀 **Kaybettin ${interaction.user}!** İskelet çıktı. **${bet.toLocaleString()} 🪙 FW Dinarı** Devlet Hazinesine aktarıldı.`,
          embeds: [],
          components: []
        });
      }
    }

    // GÜNLÜK ÖDÜL BUTONU
    if (type === 'daily') {
      const reward = parseInt(val);
      const now = Date.now();
      const cooldown = db.dailyCooldowns[interaction.user.id] || 0;
      if (now - cooldown < 86400000) {
        return interaction.reply({ content: '❌ Günlük ödülünü zaten aldın!', ephemeral: true });
      }

      addBalance(interaction.user.id, reward);
      db.dailyCooldowns[interaction.user.id] = Date.now();
      saveDB();

      await interaction.update({
        content: `🎁 Kutu açıldı! Hesabına **${reward} 🪙 FW Dinarı** eklendi!`,
        embeds: [],
        components: []
      });
    }

    // HAZIR ROL ALMA BUTONLARI (3-7-30 GÜN)
    if (type === 'buyrole') {
      const durationDays = parseInt(id);
      const roleId = val;

      const conf = ROLE_CONFIG[roleId];
      if (!conf) return interaction.reply({ content: '❌ Rol konfigürasyonu bulunamadı!', ephemeral: true });

      const cost = conf.prices[durationDays];
      if (getBalance(interaction.user.id) < cost) {
        return interaction.reply({ content: `❌ Yetersiz bakiye! Gereken: **${cost.toLocaleString()} 🪙 FW Dinarı**`, ephemeral: true });
      }

      try {
        const member = await interaction.guild.members.fetch(interaction.user.id);
        await member.roles.add(roleId);

        removeBalance(interaction.user.id, cost);

        // Süre Takibi Kaydı
        const expireDate = Date.now() + durationDays * 24 * 60 * 60 * 1000;
        db.activeTempRoles.push({
          userId: interaction.user.id,
          roleId: roleId,
          guildId: interaction.guild.id,
          expireDate: expireDate
        });
        saveDB();

        notifyFounder(interaction.guild, `🛒 <@${interaction.user.id}> (${interaction.user.tag}) kullanıcısı **${conf.name}** (<@&${roleId}>) rolünü **${durationDays} Günlüğüne** **${cost.toLocaleString()} 🪙 Dinar** ödeyerek satın aldı.`);

        return interaction.reply({
          content: `✅ <@&${roleId}> rolü **${durationDays} Günlüğüne** üzerinize eklendi! Harcanan: **${cost.toLocaleString()} 🪙 FW Dinarı**`,
          ephemeral: true
        });
      } catch (err) {
        console.error('Rol ekleme hatası:', err);
        return interaction.reply({
          content: `❌ Rol eklenirken bir hata oluştu! Lütfen botun rolünün verilecek rolden daha üstte olduğunu kontrol edin.`,
          ephemeral: true
        });
      }
    }

    // ÖZEL ODA / ROL SÜRE SEÇİMİ BUTONLARI
    if (type === 'customroom' || type === 'customrole') {
      const durationDays = parseInt(id);

      if (type === 'customroom') {
        const modal = new ModalBuilder()
          .setCustomId(`modal_room_${durationDays}`)
          .setTitle(`Özel Oda Başvurusu (${durationDays} Gün)`);

        const roomInput = new TextInputBuilder()
          .setCustomId('room_name_input')
          .setLabel('İstediğiniz Özel Oda Adı')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Örn: 💬 Elyet & Gece')
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(roomInput));
        return interaction.showModal(modal);
      }

      if (type === 'customrole') {
        const modal = new ModalBuilder()
          .setCustomId(`modal_role_${durationDays}`)
          .setTitle(`Özel Rol Başvurusu (${durationDays} Gün)`);

        const roleInput = new TextInputBuilder()
          .setCustomId('role_name_input')
          .setLabel('İstediğiniz Özel Rol Adı')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Örn: 👑 Elyet Special')
          .setRequired(true);

        const colorInput = new TextInputBuilder()
          .setCustomId('role_color_input')
          .setLabel('Rol Rengi (Renk İsmi veya Hex Kod)')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Örn: Kırmızı veya #ff0000')
          .setRequired(false);

        modal.addComponents(
          new ActionRowBuilder().addComponents(roleInput),
          new ActionRowBuilder().addComponents(colorInput)
        );
        return interaction.showModal(modal);
      }
    }
  }

  // MAĞAZA SEÇİM MENÜSÜ ETKİLEŞİMİ
  if (interaction.isStringSelectMenu() && interaction.customId === 'market_menu') {
    const selected = interaction.values[0];

    // ÖZEL ODA SEÇİMİ (3-7-30 GÜN)
    if (selected === 'custom_room_select') {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('customroom_3_select').setLabel('3 Günlük (1.000 🪙)').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('customroom_7_select').setLabel('7 Günlük (2.500 🪙)').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('customroom_30_select').setLabel('30 Günlük (8.000 🪙)').setStyle(ButtonStyle.Primary)
      );
      return interaction.reply({ content: '🔊 **Özel Oda** almak istediğiniz süreyi seçin:', components: [row], ephemeral: true });
    }

    // ÖZEL ROL SEÇİMİ (3-7-30 GÜN)
    if (selected === 'custom_role_select') {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('customrole_3_select').setLabel('3 Günlük (1.000 🪙)').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('customrole_7_select').setLabel('7 Günlük (2.500 🪙)').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('customrole_30_select').setLabel('30 Günlük (8.000 🪙)').setStyle(ButtonStyle.Primary)
      );
      return interaction.reply({ content: '🏷️ **Özel Rol** almak istediğiniz süreyi seçin:', components: [row], ephemeral: true });
    }

    // HAZIR ROLLER (3-7-30 GÜN SEÇİM BUTONLARI)
    if (ROLE_CONFIG[selected]) {
      const conf = ROLE_CONFIG[selected];
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`buyrole_3_${selected}`).setLabel(`3 Gün (${conf.prices[3].toLocaleString()} 🪙)`).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`buyrole_7_${selected}`).setLabel(`7 Gün (${conf.prices[7].toLocaleString()} 🪙)`).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`buyrole_30_${selected}`).setLabel(`30 Gün (${conf.prices[30].toLocaleString()} 🪙)`).setStyle(ButtonStyle.Success)
      );
      return interaction.reply({ content: `**${conf.name}** rolü için sürenizi seçin:`, components: [row], ephemeral: true });
    }
  }
});

// --- SÜRELİ ROL KONTROL SİSTEMİ ---
async function checkTempRoles() {
  const now = Date.now();
  const remaining = [];

  for (const item of db.activeTempRoles) {
    if (now >= item.expireDate) {
      try {
        const guild = await client.guilds.fetch(item.guildId);
        const member = await guild.members.fetch(item.userId);
        
        await member.roles.remove(item.roleId);
        console.log(`[SÜRE DOLDU] ${member.user.tag} kullanıcısından ${item.roleId} rolü geri alındı.`);

        member.send(`⌛ Satın aldığın <@&${item.roleId}> rolünün kullanma süresi dolduğu için rolün geri alındı.`).catch(() => {});
      } catch (e) {
        console.error('Süreli rol kaldırma hatası:', e);
      }
    } else {
      remaining.push(item);
    }
  }

  db.activeTempRoles = remaining;
  saveDB();
}

client.login(process.env.TOKEN);