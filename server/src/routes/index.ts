import { Router } from 'express';
import authRouter from './auth';
import sectRouter from './sect';
import cultivationRouter from './cultivation';
import taskWarRouter from './taskWar';
import tradeReportRouter from './tradeReport';

const router = Router();

router.use('/auth', authRouter);
router.use('/sect', sectRouter);
router.use('/cultivation', cultivationRouter);
router.use('/', taskWarRouter);
router.use('/', tradeReportRouter);

export default router;
