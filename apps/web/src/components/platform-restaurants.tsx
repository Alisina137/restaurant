"use client";
import {PlatformTenants,PlatformTenantDetail} from "./phase12-platform";
import {ProvisionRestaurantPanel} from "./provisioning-console";
import {useWorkspace} from "./workspace-provider";
export function PlatformRestaurants({id}:{id?:string}){
 const {workspace}=useWorkspace();
 return id?<PlatformTenantDetail id={id}/>:<>
  <ProvisionRestaurantPanel locale={workspace.locale}/>
  <PlatformTenants/>
 </>;
}
