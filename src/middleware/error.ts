import type {Request,Response,NextFunction} from "express";
import {AppError} from "../utils/errors";
export function notFound(_req:Request,_res:Response,next:NextFunction){next(new AppError(404,"Route not found."));}
export function errorHandler(error:any,_req:Request,res:Response,_next:NextFunction){
 const status=error instanceof AppError?error.statusCode:(error?.name==="ValidationError"||error?.name==="CastError"?400:error?.code===11000?409:500);
 const message=error?.code===11000?"An account with this email already exists.":status===500?"Internal server error.":error.message;
 if(status===500)console.error(error);
 res.status(status).json({message});
}
