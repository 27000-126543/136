import { sequelize } from '@/config/database';
import { logger } from '@/config/logger';
import { hashPassword } from '@/utils/crypto';
import { User, UserRole, Sect, SectPurpose, SectStyle, Disciple, Building, BuildingType, Skill, SkillType, Rarity, SectTask, TaskType, TaskStatus, Trade, TradeType, TradeStatus, Announcement, AnnouncementType } from '@/models';
import { Position } from '@shared/types';

const initDatabase = async (): Promise<void> => {
  try {
    logger.info('Starting database initialization...');

    await sequelize.authenticate();
    logger.info('Database connection established');

    await sequelize.sync({ force: true });
    logger.info('Database tables created (force: true)');

    logger.info('Creating initial data...');

    const password = await hashPassword('123456');

    const users = await User.bulkCreate([
      {
        username: 'admin',
        email: 'admin@wuxia.com',
        password,
        nickname: '武林盟主',
        role: UserRole.MASTER,
        silver: 10000,
        level: 10,
        exp: 5000,
        isOnline: false,
      },
      {
        username: 'player1',
        email: 'player1@wuxia.com',
        password,
        nickname: '令狐冲',
        role: UserRole.DISCIPLE,
        silver: 5000,
        level: 5,
        exp: 2000,
        isOnline: false,
      },
      {
        username: 'player2',
        email: 'player2@wuxia.com',
        password,
        nickname: '岳不群',
        role: UserRole.DISCIPLE,
        silver: 3000,
        level: 3,
        exp: 1000,
        isOnline: false,
      },
      {
        username: 'player3',
        email: 'player3@wuxia.com',
        password,
        nickname: '任盈盈',
        role: UserRole.DISCIPLE,
        silver: 8000,
        level: 7,
        exp: 3500,
        isOnline: false,
      },
      {
        username: 'player4',
        email: 'player4@wuxia.com',
        password,
        nickname: '东方不败',
        role: UserRole.DISCIPLE,
        silver: 15000,
        level: 15,
        exp: 8000,
        isOnline: false,
      },
    ]);

    logger.info(`Created ${users.length} users`);

    const sects = await Sect.bulkCreate([
      {
        name: '华山派',
        description: '五岳剑派之一，以剑法闻名天下。华山派历史悠久，门人弟子众多，在武林中享有盛誉。',
        purpose: SectPurpose.JUSTICE,
        style: SectStyle.HUA_SHAN,
        masterId: users[0].id,
        reputation: 5000,
        totalPower: 50000,
        memberCount: 3,
        maxMembers: 50,
        level: 3,
        recruitmentThreshold: {
          minTalent: 30,
          minLoyalty: 40,
          minLevel: 2,
        },
      },
      {
        name: '武当派',
        description: '道教名门，以太极拳和剑法著称。武当派弟子讲究修身养性，以柔克刚。',
        purpose: SectPurpose.JUSTICE,
        style: SectStyle.WUDANG,
        masterId: users[3].id,
        reputation: 8000,
        totalPower: 80000,
        memberCount: 1,
        maxMembers: 100,
        level: 5,
        recruitmentThreshold: {
          minTalent: 50,
          minLoyalty: 60,
          minLevel: 5,
        },
      },
      {
        name: '少林派',
        description: '天下第一大派，七十二绝技威震江湖。少林派讲究禅武合一，弟子遍布天下。',
        purpose: SectPurpose.JUSTICE,
        style: SectStyle.SHAOLIN,
        masterId: users[4].id,
        reputation: 10000,
        totalPower: 120000,
        memberCount: 1,
        maxMembers: 200,
        level: 8,
        recruitmentThreshold: {
          minTalent: 60,
          minLoyalty: 70,
          minLevel: 8,
        },
      },
      {
        name: '日月神教',
        description: '江湖第一大教，武功诡异，行事神秘。教中高手如云，实力深不可测。',
        purpose: SectPurpose.EVIL,
        style: SectStyle.MING_JIAO,
        masterId: users[1].id,
        reputation: -3000,
        totalPower: 90000,
        memberCount: 1,
        maxMembers: 150,
        level: 6,
        recruitmentThreshold: {
          minTalent: 40,
          minLoyalty: 80,
          minLevel: 3,
        },
      },
      {
        name: '峨眉派',
        description: '女子门派，剑法灵动飘逸。峨眉派弟子多为巾帼英雄，不让须眉。',
        purpose: SectPurpose.NEUTRAL,
        style: SectStyle.EMEI,
        masterId: users[2].id,
        reputation: 4000,
        totalPower: 45000,
        memberCount: 1,
        maxMembers: 80,
        level: 4,
        recruitmentThreshold: {
          minTalent: 35,
          minLoyalty: 50,
          minLevel: 3,
        },
      },
    ]);

    logger.info(`Created ${sects.length} sects`);

    await users[0].update({ sectId: sects[0].id, role: UserRole.MASTER });
    await users[1].update({ sectId: sects[3].id, role: UserRole.MASTER });
    await users[2].update({ sectId: sects[4].id, role: UserRole.MASTER });
    await users[3].update({ sectId: sects[1].id, role: UserRole.MASTER });
    await users[4].update({ sectId: sects[2].id, role: UserRole.MASTER });

    const disciples = await Disciple.bulkCreate([
      {
        name: '令狐冲',
        sectId: sects[0].id,
        userId: users[1].id,
        level: 8,
        exp: 6000,
        talent: {
          rootBone: 85,
          comprehension: 90,
          constitution: 70,
          luck: 75,
        },
        loyalty: 95,
        power: 8500,
        position: { x: 500, y: 500 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[0].id,
      },
      {
        name: '岳灵珊',
        sectId: sects[0].id,
        level: 5,
        exp: 3000,
        talent: {
          rootBone: 65,
          comprehension: 70,
          constitution: 60,
          luck: 80,
        },
        loyalty: 90,
        power: 4500,
        position: { x: 450, y: 550 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[0].id,
      },
      {
        name: '林平之',
        sectId: sects[0].id,
        level: 4,
        exp: 2000,
        talent: {
          rootBone: 75,
          comprehension: 80,
          constitution: 55,
          luck: 40,
        },
        loyalty: 60,
        power: 3500,
        position: { x: 550, y: 450 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[0].id,
      },
      {
        name: '宋远桥',
        sectId: sects[1].id,
        level: 12,
        exp: 10000,
        talent: {
          rootBone: 80,
          comprehension: 85,
          constitution: 75,
          luck: 70,
        },
        loyalty: 98,
        power: 12000,
        position: { x: 200, y: 200 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[3].id,
      },
      {
        name: '张翠山',
        sectId: sects[1].id,
        level: 10,
        exp: 8000,
        talent: {
          rootBone: 88,
          comprehension: 92,
          constitution: 72,
          luck: 65,
        },
        loyalty: 95,
        power: 9500,
        position: { x: 250, y: 250 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[3].id,
      },
      {
        name: '虚竹',
        sectId: sects[2].id,
        level: 15,
        exp: 15000,
        talent: {
          rootBone: 90,
          comprehension: 85,
          constitution: 95,
          luck: 90,
        },
        loyalty: 100,
        power: 18000,
        position: { x: 800, y: 200 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[4].id,
      },
      {
        name: '乔峰',
        sectId: sects[2].id,
        level: 18,
        exp: 20000,
        talent: {
          rootBone: 95,
          comprehension: 88,
          constitution: 98,
          luck: 60,
        },
        loyalty: 95,
        power: 25000,
        position: { x: 850, y: 250 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[4].id,
      },
      {
        name: '杨莲亭',
        sectId: sects[3].id,
        level: 10,
        exp: 7000,
        talent: {
          rootBone: 60,
          comprehension: 70,
          constitution: 65,
          luck: 80,
        },
        loyalty: 90,
        power: 7000,
        position: { x: 100, y: 800 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[1].id,
      },
      {
        name: '周芷若',
        sectId: sects[4].id,
        level: 9,
        exp: 6500,
        talent: {
          rootBone: 78,
          comprehension: 88,
          constitution: 68,
          luck: 72,
        },
        loyalty: 85,
        power: 7500,
        position: { x: 800, y: 800 } as Position,
        isDefected: false,
        leakedSkills: [],
        masterId: users[2].id,
      },
    ]);

    logger.info(`Created ${disciples.length} disciples`);

    const buildingTypes = [
      BuildingType.TRAINING_ROOM,
      BuildingType.SUTRA_PAVILION,
      BuildingType.ALCHEMY_LAB,
      BuildingType.ARENA,
    ];

    const buildings = [];
    for (const sect of sects) {
      for (const type of buildingTypes) {
        buildings.push({
          sectId: sect.id,
          type,
          level: Math.floor(Math.random() * 3) + 1,
          totalContribution: Math.floor(Math.random() * 5000) + 1000,
          upgradeProgress: Math.floor(Math.random() * 50),
        });
      }
    }

    const createdBuildings = await Building.bulkCreate(buildings);
    logger.info(`Created ${createdBuildings.length} buildings`);

    const skills = await Skill.bulkCreate([
      {
        name: '独孤九剑',
        type: SkillType.SWORD,
        rarity: Rarity.LEGENDARY,
        level: 1,
        maxLevel: 10,
        description: '剑魔独孤求败所创，破尽天下武功。',
        basePower: 100,
        requiredExp: 1000,
        sectId: sects[0].id,
        creatorId: users[0].id,
      },
      {
        name: '紫霞神功',
        type: SkillType.INTERNAL,
        rarity: Rarity.EPIC,
        level: 1,
        maxLevel: 10,
        description: '华山派镇派神功，练至大成可紫气东来。',
        basePower: 80,
        requiredExp: 800,
        sectId: sects[0].id,
        creatorId: users[0].id,
      },
      {
        name: '太极剑法',
        type: SkillType.SWORD,
        rarity: Rarity.EPIC,
        level: 1,
        maxLevel: 10,
        description: '武当祖师张三丰所创，讲究以柔克刚。',
        basePower: 85,
        requiredExp: 850,
        sectId: sects[1].id,
        creatorId: users[3].id,
      },
      {
        name: '九阳神功',
        type: SkillType.INTERNAL,
        rarity: Rarity.LEGENDARY,
        level: 1,
        maxLevel: 10,
        description: '少林至高内功，练至大成可金刚不坏。',
        basePower: 95,
        requiredExp: 950,
        sectId: sects[2].id,
        creatorId: users[4].id,
      },
      {
        name: '易筋经',
        type: SkillType.INTERNAL,
        rarity: Rarity.LEGENDARY,
        level: 1,
        maxLevel: 10,
        description: '少林镇派神功，可易筋洗髓，脱胎换骨。',
        basePower: 110,
        requiredExp: 1100,
        sectId: sects[2].id,
        creatorId: users[4].id,
      },
      {
        name: '降龙十八掌',
        type: SkillType.FIST,
        rarity: Rarity.LEGENDARY,
        level: 1,
        maxLevel: 10,
        description: '天下第一刚猛掌法，招式简明，威力无穷。',
        basePower: 105,
        requiredExp: 1050,
        sectId: sects[2].id,
        creatorId: users[4].id,
      },
      {
        name: '葵花宝典',
        type: SkillType.INTERNAL,
        rarity: Rarity.LEGENDARY,
        level: 1,
        maxLevel: 10,
        description: '日月神教镇教神功，威力无穷但需自宫。',
        basePower: 120,
        requiredExp: 1200,
        sectId: sects[3].id,
        creatorId: users[1].id,
      },
      {
        name: '吸星大法',
        type: SkillType.INTERNAL,
        rarity: Rarity.EPIC,
        level: 1,
        maxLevel: 10,
        description: '可吸取他人内力为己用，霸道无比。',
        basePower: 90,
        requiredExp: 900,
        sectId: sects[3].id,
        creatorId: users[1].id,
      },
      {
        name: '九阴白骨爪',
        type: SkillType.FIST,
        rarity: Rarity.EPIC,
        level: 1,
        maxLevel: 10,
        description: '九阴真经中的武功，招式狠辣，威力惊人。',
        basePower: 88,
        requiredExp: 880,
        sectId: sects[4].id,
        creatorId: users[2].id,
      },
      {
        name: '铁布衫',
        type: SkillType.INTERNAL,
        rarity: Rarity.COMMON,
        level: 1,
        maxLevel: 10,
        description: '基础外功，可强身健体，提升防御力。',
        basePower: 30,
        requiredExp: 300,
        sectId: sects[0].id,
        creatorId: users[0].id,
      },
      {
        name: '长拳',
        type: SkillType.FIST,
        rarity: Rarity.COMMON,
        level: 1,
        maxLevel: 10,
        description: '入门拳法，招式简单，适合初学者。',
        basePower: 25,
        requiredExp: 250,
        sectId: sects[0].id,
        creatorId: users[0].id,
      },
      {
        name: '基础剑法',
        type: SkillType.SWORD,
        rarity: Rarity.COMMON,
        level: 1,
        maxLevel: 10,
        description: '入门剑法，包含劈、砍、刺等基础招式。',
        basePower: 28,
        requiredExp: 280,
        sectId: sects[0].id,
        creatorId: users[0].id,
      },
    ]);

    logger.info(`Created ${skills.length} skills`);

    const tasks = await SectTask.bulkCreate([
      {
        sectId: sects[0].id,
        publisherId: users[0].id,
        type: TaskType.ESCORT,
        title: '护送镖车到洛阳',
        description: '护送一批贵重药材到洛阳城，途中可能有山贼出没。',
        difficulty: 3,
        reward: { exp: 300, contribution: 150, silver: 600 },
        startPosition: { x: 500, y: 500 } as Position,
        targetPosition: { x: 700, y: 300 } as Position,
        status: TaskStatus.PUBLISHED,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      {
        sectId: sects[0].id,
        publisherId: users[0].id,
        type: TaskType.TREASURE,
        title: '探索后山秘境',
        description: '后山发现一处古老洞穴，可能藏有武学秘籍。',
        difficulty: 5,
        reward: { exp: 500, contribution: 250, silver: 1000 },
        startPosition: { x: 500, y: 500 } as Position,
        targetPosition: { x: 400, y: 600 } as Position,
        status: TaskStatus.PUBLISHED,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
      {
        sectId: sects[1].id,
        publisherId: users[3].id,
        type: TaskType.ASSASSINATION,
        title: '清除山贼头目',
        description: '附近有山贼作恶多端，需清除其头目。',
        difficulty: 4,
        reward: { exp: 400, contribution: 200, silver: 800 },
        startPosition: { x: 200, y: 200 } as Position,
        targetPosition: { x: 350, y: 400 } as Position,
        status: TaskStatus.PUBLISHED,
        expiresAt: new Date(Date.now() + 36 * 60 * 60 * 1000),
      },
      {
        sectId: sects[2].id,
        publisherId: users[4].id,
        type: TaskType.ESCORT,
        title: '护送舍利子到五台山',
        description: '护送佛门至宝舍利子到五台山，路途遥远，需小心行事。',
        difficulty: 8,
        reward: { exp: 800, contribution: 400, silver: 2000 },
        startPosition: { x: 800, y: 200 } as Position,
        targetPosition: { x: 600, y: 100 } as Position,
        status: TaskStatus.PUBLISHED,
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
      {
        sectId: sects[3].id,
        publisherId: users[1].id,
        type: TaskType.TREASURE,
        title: '寻找葵花宝典残卷',
        description: '据传葵花宝典残卷藏于黑木崖禁地，需派人寻找。',
        difficulty: 7,
        reward: { exp: 700, contribution: 350, silver: 1500 },
        startPosition: { x: 100, y: 800 } as Position,
        targetPosition: { x: 150, y: 850 } as Position,
        status: TaskStatus.PUBLISHED,
        expiresAt: new Date(Date.now() + 60 * 60 * 60 * 1000),
      },
    ]);

    logger.info(`Created ${tasks.length} tasks`);

    const trades = await Trade.bulkCreate([
      {
        sellerId: users[1].id,
        itemType: TradeType.SKILL_BOOK,
        itemId: skills[0].id,
        itemName: '独孤九剑秘籍',
        price: 50000,
        quantity: 1,
        status: TradeStatus.LISTED,
        description: '华山派失传已久的独孤九剑秘籍，机缘巧合所得。',
      },
      {
        sellerId: users[3].id,
        itemType: TradeType.PILL,
        itemId: 'pill_1',
        itemName: '九转大还丹',
        price: 10000,
        quantity: 3,
        status: TradeStatus.LISTED,
        description: '武当秘制丹药，可恢复大量气血，提升内力。',
      },
      {
        sellerId: users[4].id,
        itemType: TradeType.SKILL_BOOK,
        itemId: skills[4].id,
        itemName: '易筋经手抄本',
        price: 80000,
        quantity: 1,
        status: TradeStatus.LISTED,
        description: '少林镇派神功易筋经的手抄本，珍贵无比。',
      },
      {
        sellerId: users[2].id,
        itemType: TradeType.MATERIAL,
        itemId: 'material_1',
        itemName: '千年人参',
        price: 5000,
        quantity: 5,
        status: TradeStatus.LISTED,
        description: '深山老林采得的千年人参，可炼制高级丹药。',
      },
    ]);

    logger.info(`Created ${trades.length} trades`);

    const announcements = await Announcement.bulkCreate([
      {
        type: AnnouncementType.SYSTEM,
        title: '武林大会即将召开',
        content: '一年一度的武林大会将于下月在华山召开，届时各大门派将齐聚一堂，切磋武艺。',
        priority: 10,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      {
        type: AnnouncementType.TRADE,
        title: '稀有丹药上架',
        content: '武当派秘制九转大还丹已上架交易市场，数量有限，欲购从速！',
        priority: 5,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      {
        type: AnnouncementType.WAR,
        title: '门派战预告',
        content: '日月神教向华山派发起了门派战，请双方做好准备！',
        priority: 8,
        expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    ]);

    logger.info(`Created ${announcements.length} announcements`);

    logger.info('Database initialization completed successfully');
    logger.info('Default accounts:');
    logger.info('  admin / 123456 (武林盟主 - 华山派掌门)');
    logger.info('  player1 / 123456 (令狐冲 - 日月神教教主)');
    logger.info('  player2 / 123456 (岳不群 - 峨眉派掌门)');
    logger.info('  player3 / 123456 (任盈盈 - 武当派掌门)');
    logger.info('  player4 / 123456 (东方不败 - 少林派掌门)');

    process.exit(0);
  } catch (error) {
    logger.error('Database initialization failed:', error);
    process.exit(1);
  }
};

initDatabase();
