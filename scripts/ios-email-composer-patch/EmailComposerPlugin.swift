import Foundation
import Capacitor
import MessageUI

@objc(EmailComposerPlugin)
public class EmailComposerPlugin: CAPPlugin, CAPBridgedPlugin, MFMailComposeViewControllerDelegate {
    public let identifier = "EmailComposerPlugin"
    public let jsName = "EmailComposer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "hasAccount", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    private let implementation = EmailComposer()
    private var savedOpenCall: CAPPluginCall?

    @objc func hasAccount(_ call: CAPPluginCall) {
        call.resolve(["hasAccount": self.implementation.canSendMail()])
    }

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                if !self.implementation.canSendMail() {
                    call.reject("No email account is configured on this device.")
                    return
                }
                self.savedOpenCall = call
                let draft = try self.implementation.getMailComposerFromCall(call, delegateTo: self)
                self.bridge?.viewController?.present(draft, animated: true, completion: nil)
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    public func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
        controller.dismiss(animated: true, completion: nil)
        if let call = self.savedOpenCall {
            call.resolve()
            self.savedOpenCall = nil
        }
    }
}
