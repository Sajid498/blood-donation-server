import {Router} from "express";import {requireAuth,allowRoles} from "../middleware/auth";import {asyncHandler} from "../utils/asyncHandler";import {User} from "../models/User";import {Donation} from "../models/Donation";import {Fund} from "../models/Fund";
const router=Router();
router.get("/stats",requireAuth,allowRoles("admin","volunteer"),asyncHandler(async(_req,res)=>{
 const [totalUsers,totalRequests,funds,daily]=await Promise.all([
  User.countDocuments({role:"donor"}),Donation.countDocuments(),Fund.aggregate([{$match:{paymentStatus:"paid"}},{$group:{_id:null,total:{$sum:"$amount"}}}]),
  Donation.aggregate([{$match:{createdAt:{$gte:new Date(Date.now()-6*86400000)}}},{$group:{_id:{$dayOfWeek:"$createdAt"},count:{$sum:1}}}])
 ]);
 const days=Array(7).fill(0);for(const d of daily)days[(d._id+5)%7]=d.count;
 res.json({totalUsers,totalRequests,totalFunding:funds[0]?.total||0,dailyRequests:days});
}));
export default router;
