import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import CashfreePaymentService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [CashfreePaymentService],
})
