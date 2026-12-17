import React from "react";
import { Flame } from "lucide-react";
import PageHeader from "../components/ui/PageHeader.jsx";
import PrivacyFirewallPanel from "../components/firewall/PrivacyFirewallPanel.jsx";

export default function FirewallPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Real-Time Text & Prompt Guard"
        icon={Flame}
        title="AI Privacy Firewall"
        description="Analyze outgoing prompts, emails, or text snippets in real time before sharing. Uses the same local detection API built for the Chrome extension."
      />
      <PrivacyFirewallPanel />
    </div>
  );
}
