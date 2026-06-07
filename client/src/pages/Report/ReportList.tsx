import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Space, message } from 'antd';
import { EyeOutlined, DownloadOutlined, BarChartOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { reportApi } from '@/services/api';
import { formatDate, formatRelativeTime } from '@/utils/format';
import type { WeeklyReport, PaginatedResponse } from '@/types';
import type { ColumnsType } from 'antd/es/table';
import Loading from '@/components/Common/Loading';
import Empty from '@/components/Common/Empty';
import { useAuthStore } from '@/store';

const ReportList: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResponse<WeeklyReport>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });

  const fetchReports = async (page = 1, pageSize = 10) => {
    if (!user?.sectId) return;
    setLoading(true);
    try {
      const result = await reportApi.getReports({
        page,
        pageSize,
      });
      setData(result);
    } catch {
      message.error('获取报告列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.sectId) {
      fetchReports();
    }
  }, [user?.sectId]);

  const handleExport = async (reportId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await reportApi.exportPDF(reportId);
      message.success('报告导出成功');
    } catch {
      message.error('报告导出失败');
    }
  };

  const columns: ColumnsType<WeeklyReport> = [
    {
      title: '报告周期',
      key: 'period',
      render: (_, record) => (
        <Space>
          <BarChartOutlined style={{ color: '#1890ff' }} />
          <div>
            <div style={{ fontWeight: 500 }}>
              {formatDate(record.weekStart)} - {formatDate(record.weekEnd)}
            </div>
            <div style={{ fontSize: 12, color: '#666' }}>
              第 {new Date(record.weekStart).getMonth() + 1} 月第 {Math.ceil(new Date(record.weekStart).getDate() / 7)} 周
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: '弟子增长',
      key: 'discipleGrowth',
      render: (_, record) => {
        const totalGrowth = record.data.discipleGrowth.reduce((sum, item) => sum + item.count, 0);
        return <Tag color="green">+{totalGrowth}</Tag>;
      },
    },
    {
      title: '总收入',
      key: 'totalRevenue',
      render: (_, record) => {
        const totalSilver = record.data.taskRevenue.reduce((sum, item) => sum + item.silver, 0);
        const totalExp = record.data.taskRevenue.reduce((sum, item) => sum + item.exp, 0);
        return (
          <div>
            <div>银两: {totalSilver.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: '#666' }}>经验: {totalExp.toLocaleString()}</div>
          </div>
        );
      },
    },
    {
      title: '战力雷达',
      key: 'powerRadar',
      render: (_, record) => {
        const { attack, defense, internal, sword, fist, speed } = record.data.powerRadar;
        const totalPower = attack + defense + internal + sword + fist + speed;
        return <Tag color="blue">总战力: {totalPower.toLocaleString()}</Tag>;
      },
    },
    {
      title: '生成时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: Date) => formatRelativeTime(date),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/reports/${record.id}`)}
          >
            查看
          </Button>
          <Button
            type="link"
            icon={<DownloadOutlined />}
            onClick={(e) => handleExport(record.id, e)}
          >
            导出
          </Button>
        </Space>
      ),
    },
  ];

  if (!user?.sectId) {
    return (
      <Card style={{ textAlign: 'center', padding: '60px 0' }}>
        <Empty title="您还没有加入任何门派" description="请先加入门派后查看报告" />
        <Space style={{ marginTop: 16 }}>
          <Button type="primary" onClick={() => navigate('/sect/create')}>
            创建门派
          </Button>
          <Button onClick={() => navigate('/sect/list')}>
            加入门派
          </Button>
        </Space>
      </Card>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>周报列表</h1>
        <p style={{ color: '#999', margin: 0 }}>查看门派每周运营报告</p>
      </div>

      <Card>
        <Table
          loading={loading}
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          onRow={(record) => ({
            onClick: () => navigate(`/reports/${record.id}`),
            style: { cursor: 'pointer' },
          })}
          pagination={{
            current: data.page,
            pageSize: data.pageSize,
            total: data.total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => fetchReports(page, pageSize),
          }}
          locale={{ emptyText: <Empty title="暂无报告" description="周报将在每周一自动生成" /> }}
        />
      </Card>
    </div>
  );
};

export default ReportList;
