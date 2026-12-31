"use client";

import { useSignMessage } from "wagmi";
import { useAccount } from "wagmi";
import { signIn, useSession } from "next-auth/react";
import { Button } from "./ui/button";
import { buttonVariants } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";

export function ConnectDiscordButton() {
    const { address } = useAccount();
    const { signMessageAsync } = useSignMessage();
    const { toast } = useToast();
    const { data: session } = useSession();

    useEffect(() => {
        const connectDiscordAccount = async () => {
            const pendingConnection = localStorage.getItem(
                "pendingDiscordConnection"
            );

            if (pendingConnection && session?.discordUser?.id) {

                try {
                    const { signature, address, message } = JSON.parse(pendingConnection);

                    // Connect the Discord account
                    const response = await fetch("/api/connect-discord", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        credentials: "include",
                        body: JSON.stringify({
                            signature,
                            address,
                            message,
                        }),
                    });

                    if (!response.ok) {
                        localStorage.removeItem("pendingDiscordConnection");
                        const errorData = await response.json();
                        console.error("❌ Discord connection failed:", {
                            status: response.status,
                            statusText: response.statusText,
                            error: errorData,
                        });
                        throw new Error("Failed to connect Discord account");
                    }

                    const result = await response.json();

                    // Clear the stored data
                    localStorage.removeItem("pendingDiscordConnection");

                    toast({
                        title: "Success",
                        description: "Discord account connected successfully!",
                    });
                } catch (error) {
                    console.error("❌ Error in Discord connection flow:", error);
                    toast({
                        title: "Error",
                        description: "Failed to connect Discord account. Please try again.",
                        variant: "destructive",
                    });
                }
            } else {
            }
        };

        connectDiscordAccount();
    }, [session, toast]);

    const handleConnectDiscord = async () => {
        try {
            // Create a message to sign that includes the wallet address
            const message = `Connect Discord Account\n\nWallet: ${address}\nTimestamp: ${Date.now()}`;

            // Get the signature
            const signature = await signMessageAsync({ message });

            // Store the wallet data in localStorage
            const walletData = { signature, address, message };
            localStorage.setItem(
                "pendingDiscordConnection",
                JSON.stringify(walletData)
            );

            // Redirect to Discord OAuth with specific options
            await signIn("discord", {
                callbackUrl: "/profile",
                redirect: true,
            });
        } catch (error) {
            console.error("❌ Error in Discord connection initiation:", error);
            toast({
                title: "Error",
                description: "Failed to sign the message. Please try again.",
                variant: "destructive",
            });

            // Type guard to check if error is an object with response property
            if (error && typeof error === "object" && "response" in error) {
                const errorResponse = error.response as {
                    status: number;
                    json: () => Promise<{ connectedWallet?: string }>;
                };
                if (errorResponse.status === 400) {
                    const data = await errorResponse.json();
                    if (data.connectedWallet) {
                        toast({
                            title: "Error",
                            description: "Discord account already connected.",
                            variant: "destructive",
                        });
                    }
                }
            }
        }
    };

    return (<Button
        onClick={handleConnectDiscord}
        className={buttonVariants({ className: "w-full md:w-auto mt-2 md:mt-0" })}
    >
        Connect Discord
    </Button>);
}