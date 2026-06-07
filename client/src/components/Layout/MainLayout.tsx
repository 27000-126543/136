import React, { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Button, type MenuProps } from 'antd';
import {
  MenuUnfoldOutlined,
  MenuFoldOutlined,
  DashboardOutlined,
  TeamOutlined,
  UserOutlined,
  BuildOutlined,
  BookOutlined,
  ThunderboltOutlined,
  RocketOutlined,
  ShoppingOutlined,
  BarChartOutlined,
  TrophyOutlined,
  BellOutlined,
  LogoutOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuthStore, useUiStore, useSocketStore } from '@/store';
import { formatPower, formatSilver, getRoleName } from '@/utils/format';
import socketService from '@/services/socket';

const { Header, Sider, Content } = Layout;

const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, announcements, clearAnnouncements } = useUiStore();
  const { connected } = useSocketStore();

  const menuItems: MenuProps['items'] = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '仪表盘',
      onClick: () => navigate('/dashboard'),
    },
    {
      key: '/sect',
      icon: <TeamOutlined />,
      label: '门派',
      children: [
        { key: '/sect/list', label: '门派列表', onClick: () => navigate('/sect/list') },
        { key: '/sect/my', label: '我的门派', onClick: () => navigate('/sect/my') },
        { key: '/sect/create', label: '创建门派', onClick: () => navigate('/sect/create') },
      ],
    },
    {
      key: '/disciples',
      icon: <UserOutlined />,
      label: '弟子',
      children: [
        { key: '/disciples', label: '弟子列表', onClick: () => navigate('/disciples') },
      ],
    },
    {
      key: '/buildings',
      icon: <BuildOutlined />,
      label: '建筑',
      children: [
        { key: '/buildings', label: '建筑列表', onClick: () => navigate('/buildings') },
      ],
    },
    {
      key: '/cultivation',
      icon: <BookOutlined />,
      label: '修炼',
      children: [
        { key: '/cultivation/skills', label: '功法列表', onClick: () => navigate('/cultivation/skills') },
        { key: '/cultivation/panel', label: '修炼面板', onClick: () => navigate('/cultivation/panel') },
      ],
    },
    {
      key: '/tasks',
      icon: <ThunderboltOutlined />,
      label: '任务',
      children: [
        { key: '/tasks', label: '任务大厅', onClick: () => navigate('/tasks') },
        { key: '/tasks/my', label: '我的任务', onClick: () => navigate('/tasks/my') },
        { key: '/tasks/publish', label: '发布任务', onClick: () => navigate('/tasks/publish') },
      ],
    },
    {
      key: '/wars',
      icon: <RocketOutlined />,
      label: '门派战',
      children: [
        { key: '/wars', label: '门派战列表', onClick: () => navigate('/wars') },
      ],
    },
    {
      key: '/trade',
      icon: <ShoppingOutlined />,
      label: '交易',
      children: [
        { key: '/trade/market', label: '交易市场', onClick: () => navigate('/trade/market') },
        { key: '/trade/my', label: '我的交易', onClick: () => navigate('/trade/my') },
        { key: '/trade/list', label: '上架物品', onClick: () => navigate('/trade/list') },
        { key: '/trade/bounty', label: '悬赏列表', onClick: () => navigate('/trade/bounty') },
      ],
    },
    {
      key: '/reports-group',
      icon: <BarChartOutlined />,
      label: '报告',
      children: [
        { key: '/reports', label: '报告列表', onClick: () => navigate('/reports') },
      ],
    },
    {
      key: '/leaderboard',
      icon: <TrophyOutlined />,
      label: '排行榜',
      onClick: () => navigate('/leaderboard'),
    },
  ];

  const userMenu: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人中心',
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '设置',
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: () => {
        logout();
        socketService.disconnect();
        navigate('/login');
      },
    },
  ];

  const selectedKey = location.pathname;

  useEffect(() => {
    if (user) {
      socketService.connect();
    }
    return () => {
      socketService.disconnect();
    };
  }, [user]);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider trigger={null} collapsible collapsed={sidebarCollapsed} width={250}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
          {sidebarCollapsed ? '武' : '武侠门派系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: '0 24px', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button type="text" icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={toggleSidebar} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Badge count={announcements.length} size="small">
              <Dropdown
                menu={{ items: [
                  ...announcements.slice(0, 5).map((a, i) => ({
                    key: i.toString(),
                    label: (
                      <div>
                        <div style={{ fontWeight: 500 }}>{a.title}</div>
                        <div style={{ color: '#999', fontSize: 12 }}>{a.content}</div>
                      </div>
                    ),
                  })),
                  { type: 'divider' },
                  { key: 'clear', label: '清空通知', onClick: clearAnnouncements },
                ] }}
                placement="bottomRight"
              >
                <Button type="text" icon={<BellOutlined />} />
              </Dropdown>
            </Badge>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: connected ? '#52c41a' : '#ff4d4f', fontSize: 12 }}>
                {connected ? '已连接' : '未连接'}
              </span>
            </div>
            <Dropdown menu={{ items: userMenu }} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <Avatar src={user?.avatar} icon={<UserOutlined />} />
                <div>
                  <div style={{ fontWeight: 500 }}>{user?.username}</div>
                  <div style={{ fontSize: 12, color: '#999' }}>
                    {user?.sectId ? getRoleName(user.role) : '无门派'}
                    {user?.power ? ` | ${formatPower(user.power)}` : ''}
                    {user?.silver ? ` | ${formatSilver(user.silver)}` : ''}
                  </div>
                </div>
              </div>
            </Dropdown>
          </div>
        </Header>
        <Content style={{ margin: '24px 16px', padding: 24, background: '#fff', borderRadius: 8 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
