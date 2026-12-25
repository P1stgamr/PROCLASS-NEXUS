import { Router, type IRouter } from "express";
import healthRouter from "./health";
import aiRouter from "./ai";
import rewardedAdsRouter from "./rewardedAds";
import notificationsRouter from "./notifications";
import communityCoursesRouter from "./communityCourses";
import examSessionsRouter from "./examSessions";
import examsRouter from "./exams";
import adsRouter from "./ads";
import partnerCoursesRouter from "./partnerCourses";
import superAdminRouter from "./superAdmin";
import programmingRouter from "./programming";
import accountRouter from "./account";

const router: IRouter = Router();

router.use(healthRouter);
router.use(aiRouter);
router.use(rewardedAdsRouter);
router.use(notificationsRouter);
router.use(communityCoursesRouter);
router.use(examSessionsRouter);
router.use(examsRouter);
router.use(adsRouter);
router.use(partnerCoursesRouter);
router.use(superAdminRouter);
router.use(programmingRouter);
router.use(accountRouter);

export default router;
