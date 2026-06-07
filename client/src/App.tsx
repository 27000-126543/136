import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '@/components/Layout/MainLayout';
import ProtectedRoute from '@/components/Layout/ProtectedRoute';
import Loading from '@/components/Common/Loading';
import { useUiStore } from '@/store';

const Login = React.lazy(() => import('@/pages/Login'));
const Register = React.lazy(() => import('@/pages/Register'));
const Dashboard = React.lazy(() => import('@/pages/Dashboard'));

const SectList = React.lazy(() => import('@/pages/Sect/SectList'));
const SectDetail = React.lazy(() => import('@/pages/Sect/SectDetail'));
const CreateSect = React.lazy(() => import('@/pages/Sect/CreateSect'));
const MySect = React.lazy(() => import('@/pages/Sect/MySect'));

const DiscipleList = React.lazy(() => import('@/pages/Disciple/DiscipleList'));
const DiscipleDetail = React.lazy(() => import('@/pages/Disciple/DiscipleDetail'));

const BuildingList = React.lazy(() => import('@/pages/Building/BuildingList'));
const BuildingDetail = React.lazy(() => import('@/pages/Building/BuildingDetail'));

const SkillList = React.lazy(() => import('@/pages/Cultivation/SkillList'));
const CultivationPanel = React.lazy(() => import('@/pages/Cultivation/CultivationPanel'));

const TaskList = React.lazy(() => import('@/pages/Task/TaskList'));
const TaskDetail = React.lazy(() => import('@/pages/Task/TaskDetail'));
const MyTasks = React.lazy(() => import('@/pages/Task/MyTasks'));
const PublishTask = React.lazy(() => import('@/pages/Task/PublishTask'));

const WarList = React.lazy(() => import('@/pages/War/WarList'));
const WarDetail = React.lazy(() => import('@/pages/War/WarDetail'));
const WarReport = React.lazy(() => import('@/pages/War/WarReport'));

const Market = React.lazy(() => import('@/pages/Trade/Market'));
const MyTrades = React.lazy(() => import('@/pages/Trade/MyTrades'));
const ListItem = React.lazy(() => import('@/pages/Trade/ListItem'));
const BountyList = React.lazy(() => import('@/pages/Trade/BountyList'));

const ReportList = React.lazy(() => import('@/pages/Report/ReportList'));
const ReportDetail = React.lazy(() => import('@/pages/Report/ReportDetail'));

const Leaderboard = React.lazy(() => import('@/pages/Leaderboard/Leaderboard'));

const App: React.FC = () => {
  const { loading, setLoading } = useUiStore();

  useEffect(() => {
    setLoading(false);
  }, [setLoading]);

  return (
    <>
      {loading && <Loading fullScreen />}
      <React.Suspense fallback={<Loading fullScreen text="页面加载中..." />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />

            <Route path="/sect">
              <Route index element={<Navigate to="/sect/my" replace />} />
              <Route path="my" element={<MySect />} />
              <Route path="list" element={<SectList />} />
              <Route path="create" element={<CreateSect />} />
              <Route path=":id" element={<SectDetail />} />
            </Route>

            <Route path="/disciples">
              <Route index element={<DiscipleList />} />
              <Route path=":id" element={<DiscipleDetail />} />
            </Route>

            <Route path="/buildings">
              <Route index element={<BuildingList />} />
              <Route path=":id" element={<BuildingDetail />} />
            </Route>

            <Route path="/cultivation">
              <Route index element={<Navigate to="/cultivation/skills" replace />} />
              <Route path="skills" element={<SkillList />} />
              <Route path="panel" element={<CultivationPanel />} />
            </Route>

            <Route path="/tasks">
              <Route index element={<TaskList />} />
              <Route path="my" element={<MyTasks />} />
              <Route path="publish" element={<PublishTask />} />
              <Route path=":id" element={<TaskDetail />} />
            </Route>

            <Route path="/wars">
              <Route index element={<WarList />} />
              <Route path=":id" element={<WarDetail />} />
              <Route path=":id/report" element={<WarReport />} />
            </Route>

            <Route path="/trades">
              <Route index element={<Navigate to="/trades/market" replace />} />
              <Route path="market" element={<Market />} />
              <Route path="my" element={<MyTrades />} />
              <Route path="list" element={<ListItem />} />
              <Route path="bounties" element={<BountyList />} />
            </Route>

            <Route path="/reports">
              <Route index element={<ReportList />} />
              <Route path=":id" element={<ReportDetail />} />
            </Route>

            <Route path="/leaderboard" element={<Leaderboard />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </React.Suspense>
    </>
  );
};

export default App;
