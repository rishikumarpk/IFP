import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import coordinatesRouter from "./coordinates";
import streamsRouter from "./streams";
import dashboardRouter from "./dashboard";
import detectRouter from "./detect";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(coordinatesRouter);
router.use(streamsRouter);
router.use(dashboardRouter);
router.use(detectRouter);

export default router;
