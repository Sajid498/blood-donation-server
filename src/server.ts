import app from "./app";import {connectDB} from "./config/db";import {env} from "./config/env";
async function start(){await connectDB();app.listen(env.port,()=>console.log(`Lifeline API listening on ${env.port}`));}
start().catch(error=>{console.error("Server startup failed",error);process.exit(1);});
