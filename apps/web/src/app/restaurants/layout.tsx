import {CustomerWorkspace} from "@/components/customer-workspace";
import "../customer/workspace.css";
export default function Layout({children}:{children:React.ReactNode}){return <CustomerWorkspace>{children}</CustomerWorkspace>;}
