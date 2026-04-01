import { Router, type IRouter } from "express";
import healthRouter from "./health";
import btcRouter from "./polymarket";

const router: IRouter = Router();

router.use(healthRouter);
router.use(btcRouter);

export default router;
