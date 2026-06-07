-- 数据库索引优化脚本
-- 为常用查询字段创建索引，提升查询性能

-- User表索引
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_sect_id ON users(sect_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_online ON users(is_online);
CREATE INDEX IF NOT EXISTS idx_users_level ON users(level);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- Sect表索引
CREATE INDEX IF NOT EXISTS idx_sects_name ON sects(name);
CREATE INDEX IF NOT EXISTS idx_sects_purpose ON sects(purpose);
CREATE INDEX IF NOT EXISTS idx_sects_style ON sects(style);
CREATE INDEX IF NOT EXISTS idx_sects_reputation ON sects(reputation DESC);
CREATE INDEX IF NOT EXISTS idx_sects_total_power ON sects(total_power DESC);
CREATE INDEX IF NOT EXISTS idx_sects_member_count ON sects(member_count DESC);
CREATE INDEX IF NOT EXISTS idx_sects_master_id ON sects(master_id);
CREATE INDEX IF NOT EXISTS idx_sects_level ON sects(level);
CREATE INDEX IF NOT EXISTS idx_sects_created_at ON sects(created_at DESC);

-- Disciple表索引
CREATE INDEX IF NOT EXISTS idx_disciples_sect_id ON disciples(sect_id);
CREATE INDEX IF NOT EXISTS idx_disciples_user_id ON disciples(user_id);
CREATE INDEX IF NOT EXISTS idx_disciples_level ON disciples(level DESC);
CREATE INDEX IF NOT EXISTS idx_disciples_power ON disciples(power DESC);
CREATE INDEX IF NOT EXISTS idx_disciples_loyalty ON disciples(loyalty);
CREATE INDEX IF NOT EXISTS idx_disciples_is_defected ON disciples(is_defected);
CREATE INDEX IF NOT EXISTS idx_disciples_master_id ON disciples(master_id);
CREATE INDEX IF NOT EXISTS idx_disciples_joined_at ON disciples(joined_at DESC);
CREATE INDEX IF NOT EXISTS idx_disciples_sect_power ON disciples(sect_id, power DESC);
CREATE INDEX IF NOT EXISTS idx_disciples_sect_level ON disciples(sect_id, level DESC);

-- Skill表索引
CREATE INDEX IF NOT EXISTS idx_skills_type ON skills(type);
CREATE INDEX IF NOT EXISTS idx_skills_rarity ON skills(rarity);
CREATE INDEX IF NOT EXISTS idx_skills_sect_id ON skills(sect_id);
CREATE INDEX IF NOT EXISTS idx_skills_creator_id ON skills(creator_id);
CREATE INDEX IF NOT EXISTS idx_skills_level ON skills(level);
CREATE INDEX IF NOT EXISTS idx_skills_type_rarity ON skills(type, rarity);

-- DiscipleSkill表索引
CREATE INDEX IF NOT EXISTS idx_disciple_skills_disciple_id ON disciple_skills(disciple_id);
CREATE INDEX IF NOT EXISTS idx_disciple_skills_skill_id ON disciple_skills(skill_id);
CREATE INDEX IF NOT EXISTS idx_disciple_skills_level ON disciple_skills(level);
CREATE INDEX IF NOT EXISTS idx_disciple_skills_mastery ON disciple_skills(mastery DESC);
CREATE INDEX IF NOT EXISTS idx_disciple_skills_disciple_skill ON disciple_skills(disciple_id, skill_id);

-- Building表索引
CREATE INDEX IF NOT EXISTS idx_buildings_sect_id ON buildings(sect_id);
CREATE INDEX IF NOT EXISTS idx_buildings_type ON buildings(type);
CREATE INDEX IF NOT EXISTS idx_buildings_level ON buildings(level);
CREATE INDEX IF NOT EXISTS idx_buildings_sect_type ON buildings(sect_id, type);

-- BuildingContribution表索引
CREATE INDEX IF NOT EXISTS idx_building_contributions_building_id ON building_contributions(building_id);
CREATE INDEX IF NOT EXISTS idx_building_contributions_disciple_id ON building_contributions(disciple_id);
CREATE INDEX IF NOT EXISTS idx_building_contributions_contributed_at ON building_contributions(contributed_at DESC);
CREATE INDEX IF NOT EXISTS idx_building_contributions_building_disciple ON building_contributions(building_id, disciple_id);

-- SectTask表索引
CREATE INDEX IF NOT EXISTS idx_sect_tasks_sect_id ON sect_tasks(sect_id);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_publisher_id ON sect_tasks(publisher_id);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_type ON sect_tasks(type);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_status ON sect_tasks(status);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_accepted_by ON sect_tasks(accepted_by);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_difficulty ON sect_tasks(difficulty);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_expires_at ON sect_tasks(expires_at);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_created_at ON sect_tasks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_status_expires ON sect_tasks(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_sect_tasks_sect_status ON sect_tasks(sect_id, status);

-- TaskProgress表索引
CREATE INDEX IF NOT EXISTS idx_task_progresses_task_id ON task_progresses(task_id);
CREATE INDEX IF NOT EXISTS idx_task_progresses_disciple_id ON task_progresses(disciple_id);
CREATE INDEX IF NOT EXISTS idx_task_progresses_last_update_at ON task_progresses(last_update_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_progresses_task_disciple ON task_progresses(task_id, disciple_id);

-- Trade表索引
CREATE INDEX IF NOT EXISTS idx_trades_seller_id ON trades(seller_id);
CREATE INDEX IF NOT EXISTS idx_trades_buyer_id ON trades(buyer_id);
CREATE INDEX IF NOT EXISTS idx_trades_item_type ON trades(item_type);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
CREATE INDEX IF NOT EXISTS idx_trades_price ON trades(price);
CREATE INDEX IF NOT EXISTS idx_trades_created_at ON trades(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_sold_at ON trades(sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_type_status ON trades(item_type, status);
CREATE INDEX IF NOT EXISTS idx_trades_status_price ON trades(status, price);

-- PriceHistory表索引
CREATE INDEX IF NOT EXISTS idx_price_histories_item_type ON price_histories(item_type);
CREATE INDEX IF NOT EXISTS idx_price_histories_item_name ON price_histories(item_name);
CREATE INDEX IF NOT EXISTS idx_price_histories_traded_at ON price_histories(traded_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_histories_item_time ON price_histories(item_type, item_name, traded_at DESC);

-- SectWar表索引
CREATE INDEX IF NOT EXISTS idx_sect_wars_attacker_sect_id ON sect_wars(attacker_sect_id);
CREATE INDEX IF NOT EXISTS idx_sect_wars_defender_sect_id ON sect_wars(defender_sect_id);
CREATE INDEX IF NOT EXISTS idx_sect_wars_status ON sect_wars(status);
CREATE INDEX IF NOT EXISTS idx_sect_wars_winner ON sect_wars(winner);
CREATE INDEX IF NOT EXISTS idx_sect_wars_start_time ON sect_wars(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_sect_wars_end_time ON sect_wars(end_time DESC);
CREATE INDEX IF NOT EXISTS idx_sect_wars_attacker_status ON sect_wars(attacker_sect_id, status);
CREATE INDEX IF NOT EXISTS idx_sect_wars_defender_status ON sect_wars(defender_sect_id, status);

-- WarReport表索引
CREATE INDEX IF NOT EXISTS idx_war_reports_war_id ON war_reports(war_id);
CREATE INDEX IF NOT EXISTS idx_war_reports_attacker_sect_id ON war_reports(attacker_sect_id);
CREATE INDEX IF NOT EXISTS idx_war_reports_defender_sect_id ON war_reports(defender_sect_id);
CREATE INDEX IF NOT EXISTS idx_war_reports_winner ON war_reports(winner);
CREATE INDEX IF NOT EXISTS idx_war_reports_created_at ON war_reports(created_at DESC);

-- Announcement表索引
CREATE INDEX IF NOT EXISTS idx_announcements_type ON announcements(type);
CREATE INDEX IF NOT EXISTS idx_announcements_created_at ON announcements(created_at DESC);

-- Bounty表索引
CREATE INDEX IF NOT EXISTS idx_bounties_target_id ON bounties(target_id);
CREATE INDEX IF NOT EXISTS idx_bounties_issuer_id ON bounties(issuer_id);
CREATE INDEX IF NOT EXISTS idx_bounties_status ON bounties(status);
CREATE INDEX IF NOT EXISTS idx_bounties_reward ON bounties(reward DESC);
CREATE INDEX IF NOT EXISTS idx_bounties_expires_at ON bounties(expires_at);
CREATE INDEX IF NOT EXISTS idx_bounties_created_at ON bounties(created_at DESC);

-- WeeklyReport表索引
CREATE INDEX IF NOT EXISTS idx_weekly_reports_sect_id ON weekly_reports(sect_id);
CREATE INDEX IF NOT EXISTS idx_weekly_reports_week_start ON weekly_reports(week_start DESC);
CREATE INDEX IF NOT EXISTS idx_weekly_reports_created_at ON weekly_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_weekly_reports_sect_week ON weekly_reports(sect_id, week_start DESC);

-- 分析查询常用的复合索引
CREATE INDEX IF NOT EXISTS idx_disciples_sect_loyalty ON disciples(sect_id, loyalty) WHERE loyalty < 30;
CREATE INDEX IF NOT EXISTS idx_tasks_published ON sect_tasks(status) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_trades_listed ON trades(status) WHERE status = 'listed';
CREATE INDEX IF NOT EXISTS idx_bounties_active ON bounties(status) WHERE status = 'active';

-- 清理过期数据的部分索引
CREATE INDEX IF NOT EXISTS idx_tasks_expired ON sect_tasks(expires_at) WHERE status IN ('published', 'accepted', 'in_progress');
CREATE INDEX IF NOT EXISTS idx_bounties_expired ON bounties(expires_at) WHERE status = 'active';

-- 统计查询优化
ANALYZE users;
ANALYZE sects;
ANALYZE disciples;
ANALYZE skills;
ANALYZE buildings;
ANALYZE sect_tasks;
ANALYZE trades;
ANALYZE sect_wars;
