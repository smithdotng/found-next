// Ported from the Express app's utils/email.js (same templates and SMTP settings).
// utils/email.js
import nodemailer from 'nodemailer';
import { siteUrl } from './seo';
import { foundWhatsAppLink, FOUND_PHONE_DISPLAY, FOUND_EMAIL } from './contact';
import {
    REALTOR_REFERRAL_AGREEMENT_VERSION,
    AGENT_PROMOTER_PCT,
    AGENT_ADMIN_FEE_PCT,
    AGENT_WHT_PCT,
    VAT_PCT,
    AGENT_PAYOUT_DAYS,
} from './agreement';

/** Minimal HTML escape for untrusted values interpolated into email markup. */
const escHtml = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** True when the enquiry is credited to Found itself rather than a third-party agent. */
const FOUND_HOUSE_CODE = 'FOUND-HOUSE';
const isFoundHouseAgent = (agent) => !!agent && (agent.referralCode === FOUND_HOUSE_CODE || agent.isHouse === true);

// Create transporter for Hostinger
const createTransporter = () => {
    console.log('📧 [Email] Creating transporter...');
    
    // Check if email credentials are configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log('⚠️ [Email] Email credentials not configured. Emails will not be sent.');
        console.log('   Please set EMAIL_USER and EMAIL_PASS in your .env file');
        return null;
    }
    
    console.log('📧 [Email] EMAIL_USER:', process.env.EMAIL_USER);
    console.log('📧 [Email] EMAIL_HOST:', process.env.EMAIL_HOST);
    console.log('📧 [Email] EMAIL_PORT:', process.env.EMAIL_PORT);
    
    try {
        const transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST || 'smtp.hostinger.com',
            port: parseInt(process.env.EMAIL_PORT) || 465,
            secure: true,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
            tls: {
                rejectUnauthorized: false
            },
            debug: true,
            logger: true
        });
        
        console.log('✅ [Email] Email transporter created successfully');
        return transporter;
    } catch (error) {
        console.error('❌ [Email] Error creating email transporter:', error.message);
        return null;
    }
};

// Test email configuration
const testEmailConfig = async () => {
    console.log('\n🔧 [Email] Testing email configuration...');
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Email configuration is missing');
            return false;
        }
        
        await transporter.verify();
        console.log('✅ [Email] Email configuration is working correctly!');
        return true;
    } catch (error) {
        console.error('❌ [Email] Email configuration error:', error.message);
        return false;
    }
};

// ============= WELCOME EMAILS =============

// Send welcome email to realtor
const sendWelcomeEmailToRealtor = async (user) => {
    console.log(`\n📧 [Email] Sending welcome email to realtor: ${user.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: user.email,
            subject: 'Welcome to Found Projects! 🏠',
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Welcome to Found Projects</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .header h1 { margin: 0; font-size: 28px; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .btn { display: inline-block; background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                        .btn:hover { background: #ff5252; }
                        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
                        .feature-list { list-style: none; padding: 0; }
                        .feature-list li { padding: 8px 0; border-bottom: 1px solid #e0e0e0; }
                        .feature-list li:last-child { border-bottom: none; }
                        .feature-list li i { color: #28a745; margin-right: 10px; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>Welcome to Found.ng! 🏠</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${user.name}!</h2>
                            <p>Thank you for registering as a Realtor on Found. We're excited to have you on board!</p>
                            
                            <h3>What you can do now:</h3>
                            <ul class="feature-list">
                                <li><i>✓</i> List unlimited properties for free</li>
                                <li><i>✓</i> Reach thousands of potential buyers and tenants</li>
                                <li><i>✓</i> Get verified leads from serious prospects</li>
                                <li><i>✓</i> Access our network of professional agents</li>
                                <li><i>✓</i> Track property views and inquiries</li>
                            </ul>
                            
                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard" class="btn">Go to Your Dashboard</a>
                            </div>
                            
                            <p><strong>Next Steps:</strong></p>
                            <ol>
                                <li>Complete your profile information</li>
                                <li>Add your first property listing</li>
                                <li>Start receiving inquiries from interested buyers</li>
                            </ol>
                            
                            <p>Best regards,<br>The Found Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Welcome email sent to realtor: ${user.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending welcome email to realtor:`, error.message);
        return false;
    }
};

// Send welcome email to agent
const sendWelcomeEmailToAgent = async (user) => {
    console.log(`\n📧 [Email] Sending welcome email to agent: ${user.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: user.email,
            subject: 'Welcome to Found Agent Network! 🚀',
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Welcome to Found Properties Agent Network</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .btn { display: inline-block; background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                        .commission-box { background: #e8f5e9; padding: 20px; border-radius: 10px; text-align: center; margin: 20px 0; }
                        .commission-box .percentage { font-size: 36px; font-weight: bold; color: #ff6b6b; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>Welcome to the Agent Network! 🚀</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${user.name}!</h2>
                            <p>Congratulations on joining the Found Agent Network! Your application is currently under review and will be approved within 24-48 hours.</p>
                            
                            <div class="commission-box">
                                <h3>💰 Your Commission Structure</h3>
                                <p>Earn <span class="percentage">70%</span> on every successful transaction!</p>
                            </div>
                            
                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard" class="btn">Track Application Status</a>
                            </div>
                            
                            <p>Best regards,<br>The Found Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Welcome email sent to agent: ${user.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending welcome email to agent:`, error.message);
        return false;
    }
};

// Send agent approval email
const sendAgentApprovalEmail = async (agent) => {
    console.log(`\n📧 [Email] Sending approval email to agent: ${agent.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: agent.email,
            subject: 'Congratulations! Your Agent Application has been Approved! 🎉',
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Agent Application Approved!</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .btn { display: inline-block; background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>🎉 Congratulations! 🎉</h1>
                        </div>
                        <div class="content">
                            <h2>Dear ${agent.name},</h2>
                            <p>Great news! Your agent application has been <strong>approved</strong>.</p>
                            
                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard" class="btn">Go to Your Dashboard</a>
                            </div>
                            
                            <p>Your unique referral code is: <strong>${agent.agentProfile.uniqueLink}</strong></p>
                            
                            <p>Best regards,<br>The Found Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Approval email sent to agent: ${agent.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending approval email to agent:`, error.message);
        return false;
    }
};

// ============= INQUIRY NOTIFICATION EMAILS =============

// Send inquiry notification to realtor (property owner)
/** Public link to a listing (shortlets live under /apartments). */
const propertyLink = (baseUrl, property) =>
    `${baseUrl}/${property && property.propertyType === 'shortlet' ? 'apartments' : 'properties'}/${property && property.slug ? property.slug : ''}`;

const sendInquiryNotificationToRealtor = async (inquiry, property, realtor) => {
    console.log(`\n📧 [Email] Sending inquiry notification to realtor: ${realtor.email}`);

    try {
        const transporter = createTransporter();

        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }

        const baseUrl = siteUrl();
        const link = propertyLink(baseUrl, property);
        const ref = String(inquiry._id || '').slice(-8).toUpperCase();
        const realtorName = realtor.company ? `${realtor.name} (${realtor.company})` : realtor.name;

        // Who is the agent on this enquiry? A third-party agent referral gets the
        // full commission + formal agreement. No referral => Found is the agent.
        const agent = inquiry.agent || null;
        const foundIsAgent = !agent || !agent.name || isFoundHouseAgent(agent);
        const agentReferred = !foundIsAgent;

        // Mandatory WhatsApp availability confirmation to Found's official number.
        const waText =
            `FOUND — Availability confirmation\n` +
            `Property: ${property.title}\n` +
            `Listing ref: ${ref}\n` +
            `Listed by: ${realtorName}\n\n` +
            `I confirm this property is STILL AVAILABLE at the listed price and terms.`;
        const waHref = foundWhatsAppLink(waText);

        // Standing Realtor Referral Commission Agreement — signed once on the dashboard.
        const signUrl = `${baseUrl}/dashboard/referral-agreement`;
        const agreementSigned = !!realtor.agreementSigned && realtor.agreementVersion === REALTOR_REFERRAL_AGREEMENT_VERSION;
        const agreementNote = agreementSigned
            ? `<p style="font-size:13px;color:#475569;margin:10px 0 0;background:#ecfdf5;border-radius:8px;padding:10px 12px">✅ Your <strong>Realtor Referral Commission Agreement</strong> is signed (v${REALTOR_REFERRAL_AGREEMENT_VERSION}) — these terms apply automatically. <a href="${signUrl}">View your agreement</a>.</p>`
            : `<p style="font-size:13px;color:#8a5a00;margin:10px 0 0;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px">⚠️ You haven't signed your <strong>Realtor Referral Commission Agreement</strong> yet. It's a one-time signature that lets Found pay your ${AGENT_PROMOTER_PCT}% share on referred deals. <a href="${signUrl}"><strong>Review &amp; sign it here</strong></a>.</p>`;

        const commissionBlock = agentReferred
            ? `
                            <div class="inquiry-box" style="border-left-color:#1b5e85">
                                <h3>💷 Your commission on this referral</h3>
                                <p>This enquiry came through <strong>${escHtml(agent.name)}</strong>, a registered Found agent. If it leads to a completed transaction on Found, you — as the listing realtor — are entitled to <strong>${AGENT_PROMOTER_PCT}% of the agency fee</strong> Found collects (the agency fee is capped at 10% of the transaction value).</p>
                                <p style="margin-bottom:6px"><strong>Your ${AGENT_PROMOTER_PCT}% is paid net of the following deductions, where applicable:</strong></p>
                                <ul style="margin:0 0 6px;padding-left:20px;color:#475569;font-size:14px">
                                    <li>Administrative fee — ${AGENT_ADMIN_FEE_PCT}% of the agency fee</li>
                                    <li>Withholding tax — currently ${AGENT_WHT_PCT}% on commissions (remitted by Found)</li>
                                    <li>VAT — at the prevailing rate, currently ${VAT_PCT}%, where chargeable</li>
                                    <li>Stamp duty — at the applicable rate, where chargeable</li>
                                    <li>Any other fees, levies or taxes applicable to the transaction under law</li>
                                </ul>
                                <p style="font-size:14px;color:#475569">Found pays your net share to your nominated account within <strong>${AGENT_PAYOUT_DAYS} days</strong> of the transaction being concluded and the agency fee received. Found handles all correspondence with the enquirer — contact us at <a href="mailto:${FOUND_EMAIL}">${FOUND_EMAIL}</a> to follow this deal.</p>
                                ${agreementNote}
                            </div>`
            : `
                            <div class="inquiry-box" style="border-left-color:#f5b544">
                                <h3>🏷️ No agent referral — Found is the agent</h3>
                                <p>This enquiry did not come through a Found agent's referral link. In line with Found's terms, <strong>Found is automatically recorded as the agent</strong> for this enquiry and any resulting transaction, and takes the agent's share of the agency fee.</p>
                                <p style="font-size:14px;color:#475569">You remain the listing realtor and are paid your <strong>${AGENT_PROMOTER_PCT}% listing-realtor share</strong> of the agency fee (net of applicable administrative fee, withholding tax, VAT, stamp duty and other applicable fees). Found manages the enquiry from here — reach us at <a href="mailto:${FOUND_EMAIL}">${FOUND_EMAIL}</a>.</p>
                                ${agreementNote}
                            </div>`;

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: realtor.email,
            subject: `Action needed — new enquiry on your property: ${property.title}`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>New Property Enquiry</title>
                    <style>
                        body { font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #0f172a; margin: 0; background: #f1f5f9; }
                        .container { max-width: 600px; margin: 0 auto; padding: 24px 12px; }
                        .card { background: #ffffff; border-radius: 14px; overflow: hidden; }
                        .header { background: #12334a; color: #fff; padding: 22px 28px; font-size: 18px; font-weight: 700; }
                        .header span { color: #f2a0a5; }
                        .content { padding: 24px 28px; }
                        .inquiry-box { background: #f8fafc; padding: 16px 18px; border-radius: 10px; margin: 16px 0; border-left: 4px solid #1b5e85; }
                        .inquiry-box h3 { margin: 0 0 8px; font-size: 15px; color: #12334a; }
                        .action { background: #fff5f5; border: 1px solid #f3c7ca; border-radius: 12px; padding: 18px; margin: 18px 0; }
                        .action h3 { margin: 0 0 6px; color: #cb4850; font-size: 16px; }
                        .wa-btn { display: inline-block; background: #25D366; color: #fff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 13px 22px; border-radius: 10px; margin: 10px 0 6px; }
                        .btn { display: inline-block; background: #1b5e85; color: #fff; padding: 11px 20px; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 14px; margin: 6px 6px 0 0; }
                        .btn.secondary { background: #0f172a; }
                        .agreement { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin: 10px 0 4px; }
                        .footer { padding: 18px 28px; font-size: 12px; color: #94a3b8; }
                        a { color: #1b5e85; }
                    </style>
                </head>
                <body>
                    <div class="container">
                      <div class="card">
                        <div class="header">Found <span>Projects &amp; Realty</span></div>
                        <div class="content">
                            <h2 style="margin:0 0 10px;font-size:20px">Hello ${escHtml(realtor.name)},</h2>
                            <p>You've received a new enquiry on your property: <a href="${link}"><strong>${escHtml(property.title)}</strong></a> <span style="color:#64748b">(ref ${ref})</span></p>

                            <div class="action">
                                <h3>⚠️ Action required: confirm availability</h3>
                                <p style="margin:0 0 4px">Before Found progresses this enquiry, you must confirm the property is <strong>still available</strong> by sending a WhatsApp message to Found's official number.</p>
                                <a class="wa-btn" href="${waHref}">✅ Confirm availability on WhatsApp</a>
                                <p style="margin:4px 0 0;font-size:13px;color:#475569">Found official WhatsApp: <strong>${FOUND_PHONE_DISPLAY}</strong>. If the button doesn't open, message that number and quote ref <strong>${ref}</strong>. Found only moves an enquiry forward once your confirmation is received.</p>
                            </div>

                            <div class="inquiry-box">
                                <h3>📝 Enquiry details</h3>
                                <p style="margin:0 0 6px"><strong>Name:</strong> ${escHtml(inquiry.name)}</p>
                                <p style="margin:0 0 4px"><strong>Message:</strong></p>
                                <p style="margin:0">${escHtml(inquiry.message).replace(/\n/g, '<br>')}</p>
                            </div>
                            ${commissionBlock}

                            <div style="text-align:center;margin-top:18px">
                                <a href="${baseUrl}/dashboard/inquiries" class="btn">View all enquiries</a>
                                <a href="${link}" class="btn secondary">View property</a>
                            </div>

                            <p style="margin-top:20px">Best regards,<br>The Found Projects &amp; Realty team</p>
                        </div>
                        <div class="footer">
                            Found Projects &amp; Realty Limited · Suite 5 Gwandal Centre, Wuse 2, Abuja · ${FOUND_PHONE_DISPLAY} · ${FOUND_EMAIL}<br>
                            &copy; ${new Date().getFullYear()} Found Projects &amp; Realty Limited. All rights reserved.
                        </div>
                      </div>
                    </div>
                </body>
                </html>
            `,
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Inquiry notification sent to realtor: ${realtor.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending inquiry notification to realtor:`, error.message);
        return false;
    }
};

// Send inquiry notification to agent (if referred)
const sendInquiryNotificationToAgent = async (inquiry, property, agent) => {
    console.log(`\n📧 [Email] Sending inquiry notification to agent: ${agent.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: agent.email,
            subject: `Lead Generated: Someone inquired on property you promoted! 🎯`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Lead Generated</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .lead-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #28a745; }
                        .btn { display: inline-block; background: #28a745; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>🎯 New Lead Generated!</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${agent.name},</h2>
                            <p>Someone just inquired about a property you promoted through your referral link!</p>
                            
                            <div class="lead-box">
                                <h3>📝 Lead Details:</h3>
                                <p><strong>Property:</strong> <a href="${propertyLink(baseUrl, property)}">${property.title}</a></p>
                                <p><strong>Link:</strong> <a href="${propertyLink(baseUrl, property)}">${propertyLink(baseUrl, property)}</a></p>
                                <p><strong>Inquirer Name:</strong> ${inquiry.name}</p>
                                
                                <p><strong>Message:</strong></p>
                                <p>${inquiry.message.replace(/\n/g, '<br>')}</p>
                            </div>
                            
                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard/promotions" class="btn">View Your Promotions</a>
                            </div>
                            
                            <p><strong>What happens next?</strong></p>
                            <ul>
                                <li>This transaction is now <strong>locked to you</strong>. Found handles all correspondence with the enquirer and the realtor.</li>
                                <li>Contact Found at <a href="mailto:admin@found.ng">admin@found.ng</a> to track the progress of this deal</li>
                                <li>If a transaction occurs, you earn <strong>70% commission</strong></li>
                                <li>Track all your leads in your agent dashboard</li>
                            </ul>
                            
                            <p>Best regards,<br>The Found Properties Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Inquiry notification sent to agent: ${agent.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending inquiry notification to agent:`, error.message);
        return false;
    }
};

// Send admin notification for new inquiry
const sendAdminInquiryNotification = async (inquiry, property) => {
    console.log(`\n📧 [Email] Sending admin notification for new inquiry`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const adminEmail = process.env.ADMIN_EMAIL || 'admin@found.ng';
        const baseUrl = siteUrl();
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: adminEmail,
            subject: `[Admin Alert] New Property Inquiry Received`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Admin Alert: New Inquiry</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .inquiry-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #667eea; }
                        .btn { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>📬 Admin Alert: New Inquiry</h1>
                        </div>
                        <div class="content">
                            <h2>New Property Inquiry Received</h2>
                            
                            <div class="inquiry-box">
                                <h3>📝 Inquiry Details:</h3>
                                <p><strong>Property:</strong> <a href="${propertyLink(baseUrl, property)}">${property.title}</a></p>
                                <p><strong>Link:</strong> <a href="${propertyLink(baseUrl, property)}">${propertyLink(baseUrl, property)}</a></p>
                                <p><strong>Inquirer:</strong> ${inquiry.name}</p>
                                <p><strong>Email:</strong> ${inquiry.email}</p>
                                <p><strong>Phone:</strong> ${inquiry.phone || 'Not provided'}</p>
                                <p><strong>Message:</strong></p>
                                <p>${inquiry.message.replace(/\n/g, '<br>')}</p>
                            </div>
                            ${inquiry.realtor && inquiry.realtor.name ? `
                            <div class="inquiry-box">
                                <h3>🏢 Listing Realtor:</h3>
                                <p><strong>Name:</strong> ${inquiry.realtor.company ? `${inquiry.realtor.company} (${inquiry.realtor.name})` : inquiry.realtor.name}</p>
                                <p><strong>Email:</strong> ${inquiry.realtor.email || 'Not provided'}</p>
                                <p><strong>Phone:</strong> ${inquiry.realtor.phone || 'Not provided'}</p>
                            </div>` : ''}
                            ${inquiry.agent && inquiry.agent.name && !isFoundHouseAgent(inquiry.agent) ? `
                            <div class="inquiry-box" style="border-left-color:#e05a63">
                                <h3>🤝 Agent-referred: this transaction is locked to the agent</h3>
                                <p><strong>Agent:</strong> ${inquiry.agent.name}</p>
                                <p><strong>Email:</strong> ${inquiry.agent.email || 'Not provided'}</p>
                                <p><strong>Phone:</strong> ${inquiry.agent.phone || 'Not provided'}</p>
                                <p><strong>Referral code:</strong> ${inquiry.agent.referralCode || '—'}</p>
                                <p>The realtor and the agent have <strong>not</strong> been given the enquirer's contact details. Found handles all correspondence.</p>
                            </div>` : `
                            <div class="inquiry-box" style="border-left-color:#f5b544">
                                <h3>🏷️ No agent referral — Found is the agent</h3>
                                <p>This enquiry did not come through an agent's link, so Found is automatically recorded as the agent and takes the agent's share of the agency fee. The listing realtor earns their ${AGENT_PROMOTER_PCT}% share and has <strong>not</strong> been given the enquirer's contact — Found handles correspondence.</p>
                            </div>`}
                            
                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard/inquiries" class="btn">View Inquiry in Admin Panel</a>
                            </div>
                            
                            <p>Best regards,<br>Found Properties System</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin notification sent`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin notification:`, error.message);
        return false;
    }
};

// ============= REPLY NOTIFICATION EMAILS =============

// Send reply notification to inquirer
const sendInquiryReplyEmail = async (inquiry, replyMessage, repliedBy) => {
    console.log(`\n📧 [Email] Sending reply notification to inquirer: ${inquiry.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        const propertyUrl = `${baseUrl}/properties/${inquiry.property?.slug}`;
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: inquiry.email,
            subject: `Response to your inquiry about ${inquiry.propertyTitle}`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Response to Your Inquiry</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .reply-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #28a745; }
                        .btn { display: inline-block; background: #28a745; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>📨 Response to Your Inquiry</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${inquiry.name},</h2>
                            <p>Thank you for your inquiry about <a href="${propertyUrl}"><strong>${inquiry.propertyTitle}</strong></a>. We have received a response from our team.</p>
                            
                            <div class="reply-box">
                                <h3>📝 Response:</h3>
                                <p>${replyMessage.replace(/\n/g, '<br>')}</p>
                                <hr>
                                <small>Replied by: ${repliedBy}</small>
                            </div>
                            
                            <div style="text-align: center;">
                                <a href="${propertyUrl}" class="btn">View Property Again</a>
                            </div>
                            
                            <p>If you have any further questions, feel free to reply to this email or contact us directly.</p>
                            
                            <p>Best regards,<br>The Found Properties Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Reply email sent to inquirer: ${inquiry.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending reply email:`, error.message);
        return false;
    }
};

// ============= PASSWORD RESET EMAIL =============

// Send password reset email
const sendPasswordResetEmail = async (user, resetToken) => {
    console.log(`\n📧 [Email] Sending password reset email to: ${user.email}`);
    
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        
        const baseUrl = siteUrl();
        const resetLink = `${baseUrl}/reset-password/${resetToken}`;
        
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: user.email,
            subject: 'Password Reset Request - Found Properties',
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Password Reset</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: #ff6b6b; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .btn { display: inline-block; background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>Password Reset Request</h1>
                        </div>
                        <div class="content">
                            <p>Hello ${user.name},</p>
                            <p>We received a request to reset your password. Click the button below to create a new password:</p>
                            
                            <div style="text-align: center;">
                                <a href="${resetLink}" class="btn">Reset Password</a>
                            </div>
                            
                            <p>This link will expire in 1 hour.</p>
                            <p>If you didn't request this, please ignore this email.</p>
                            
                            <p>Best regards,<br>The Found Properties Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Password reset email sent to: ${user.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending password reset email:`, error.message);
        return false;
    }
};

// ============= ADMIN ACCOUNT/PROPERTY NOTIFICATIONS =============

// Notify admin when a new account (realtor or agent) is created
const sendAdminNewAccountNotification = async (user) => {
    console.log(`\n📧 [Email] Sending admin notification for new account: ${user.email}`);

    try {
        const transporter = createTransporter();

        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }

        const adminEmail = process.env.ADMIN_EMAIL || 'admin@found.ng';
        const baseUrl = siteUrl();
        const accountType = user.userType === 'agent' ? 'Agent' : 'Realtor';

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: adminEmail,
            subject: `[Admin Alert] New ${accountType} Account Created`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Admin Alert: New Account</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .info-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #667eea; }
                        .btn { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>👤 New ${accountType} Registered</h1>
                        </div>
                        <div class="content">
                            <h2>A new ${accountType.toLowerCase()} account has just been created</h2>

                            <div class="info-box">
                                <h3>📝 Account Details:</h3>
                                <p><strong>Name:</strong> ${user.name}</p>
                                <p><strong>Email:</strong> ${user.email}</p>
                                <p><strong>Phone:</strong> ${user.phone || 'Not provided'}</p>
                                <p><strong>Account Type:</strong> ${accountType}</p>
                                <p><strong>Registered:</strong> ${new Date(user.createdAt || Date.now()).toLocaleString()}</p>
                            </div>

                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard/users?type=${user.userType || 'all'}&q=${encodeURIComponent(user.email || '')}" class="btn">View in Admin Panel</a>
                            </div>

                            <p>Best regards,<br>Found Properties System</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin new-account notification sent`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin new-account notification:`, error.message);
        return false;
    }
};

// Notify admin when a new property is listed
const sendAdminNewPropertyNotification = async (property, owner) => {
    console.log(`\n📧 [Email] Sending admin notification for new property: ${property.title}`);

    try {
        const transporter = createTransporter();

        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }

        const adminEmail = process.env.ADMIN_EMAIL || 'admin@found.ng';
        const baseUrl = siteUrl();
        const loc = property.location || {};
        const locationText = [loc.city, loc.state].filter(Boolean).join(', ') || 'Not specified';

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: adminEmail,
            subject: `[Admin Alert] New Property Listed: ${property.title}`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Admin Alert: New Property</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #ff6b6b 0%, #ff5252 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .info-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #ff6b6b; }
                        .btn { display: inline-block; background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>🏠 New Property Listed</h1>
                        </div>
                        <div class="content">
                            <h2>A new property has just been listed</h2>

                            <div class="info-box">
                                <h3>📝 Property Details:</h3>
                                <p><strong>Title:</strong> ${property.title}</p>
                                <p><strong>Type:</strong> ${property.propertyType || 'N/A'} (${property.transactionType || 'N/A'})</p>
                                <p><strong>Price:</strong> ₦${property.price ? Number(property.price).toLocaleString() : 'N/A'}</p>
                                <p><strong>Location:</strong> ${locationText}</p>
                                <p><strong>Status:</strong> ${property.status || 'N/A'}</p>
                                <p><strong>Listed By:</strong> ${owner ? owner.name : 'Unknown'} ${owner && owner.email ? '(' + owner.email + ')' : ''}</p>
                            </div>

                            <div style="text-align: center;">
                                <a href="${baseUrl}/dashboard/approvals" class="btn">Review in Admin Panel</a>
                            </div>

                            <p>Best regards,<br>Found Properties System</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin new-property notification sent`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin new-property notification:`, error.message);
        return false;
    }
};

// ============= ADMIN -> AGENT DIRECT MESSAGE =============

// Send a direct message from an admin to an agent
const sendAdminMessageToAgent = async (agent, subject, message) => {
    console.log(`\n📧 [Email] Sending admin direct message to agent: ${agent.email}`);

    try {
        const transporter = createTransporter();

        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: agent.email,
            subject: subject,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>${subject}</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .message-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #667eea; }
                        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>Found Projects & Realty</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${agent.name},</h2>
                            <div class="message-box">
                                ${message.replace(/\n/g, '<br>')}
                            </div>
                            <p>Best regards,<br>The Found Properties Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                            <p>You are receiving this message because you are a registered agent on Found.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin message sent to agent: ${agent.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin message to agent:`, error.message);
        return false;
    }
};

// Send a direct message from an admin to a realtor
const sendAdminMessageToRealtor = async (realtor, subject, message) => {
    console.log(`\n📧 [Email] Sending admin direct message to realtor: ${realtor.email}`);

    try {
        const transporter = createTransporter();

        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: realtor.email,
            subject: subject,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>${subject}</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
                        .message-box { background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #667eea; }
                        .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h1>Found Projects & Realty</h1>
                        </div>
                        <div class="content">
                            <h2>Hello ${realtor.name},</h2>
                            <div class="message-box">
                                ${message.replace(/\n/g, '<br>')}
                            </div>
                            <p>Best regards,<br>The Found Properties Team</p>
                        </div>
                        <div class="footer">
                            <p>&copy; 2026 Found Projects & Realty Limited. All rights reserved.</p>
                            <p>You are receiving this message because you are a registered realtor on Found.</p>
                        </div>
                    </div>
                </body>
                </html>
            `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin message sent to realtor: ${realtor.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin message to realtor:`, error.message);
        return false;
    }
};

// ============= NEWSLETTER CAMPAIGNS =============

// Wrap campaign content in the branded, hero-bg styled template
const buildNewsletterHtml = (subject, contentHtml, unsubscribeUrl) => {
    const baseUrl = siteUrl();
    const heroUrl = `${baseUrl}/assets/images/hero-bg.jpg`;

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${subject}</title>
        </head>
        <body style="margin:0; padding:0; background:#eef0f4; font-family:Arial, Helvetica, sans-serif; color:#333; line-height:1.7;">
            <div style="max-width:640px; margin:0 auto; background:#ffffff;">
                <!-- Hero header (hero-bg.jpg) -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1a1a2e; background-image:url('${heroUrl}'); background-size:cover; background-position:center;">
                    <tr>
                        <td style="background:rgba(26,26,46,0.62); padding:55px 40px; text-align:center;">
                            <h1 style="margin:0; color:#ffffff; font-size:26px; letter-spacing:0.5px;">Found Projects &amp; Realty</h1>
                            <p style="margin:8px 0 0; color:#f0c674; font-size:14px; text-transform:uppercase; letter-spacing:2px;">Nigeria's Premier Property Marketplace</p>
                        </td>
                    </tr>
                </table>

                <!-- Body content -->
                <div style="padding:35px 40px; font-size:15px; color:#333;">
                    ${contentHtml}
                </div>

                <!-- Footer -->
                <div style="background:#1a1a2e; padding:28px 40px; text-align:center; color:#c8c8d4; font-size:12px; line-height:1.6;">
                    <p style="margin:0 0 6px;"><strong style="color:#fff;">Found Projects &amp; Realty Limited</strong></p>
                    <p style="margin:0 0 6px;">📞 +234 909 235 7149 &nbsp;|&nbsp; 📧 hello@found.ng</p>
                    <p style="margin:0 0 12px;"><a href="${baseUrl}" style="color:#f0c674; text-decoration:none;">found.ng</a> &nbsp;|&nbsp; @founddotng</p>
                    <p style="margin:0; color:#8a8a9a;">© 2026 Found Projects &amp; Realty Limited. You are receiving this email because you are registered on our platform.
                    ${unsubscribeUrl ? ` &nbsp;|&nbsp; <a href="${unsubscribeUrl}" style="color:#8a8a9a; text-decoration:underline;">Unsubscribe</a>` : ''}</p>
                </div>
            </div>
        </body>
        </html>
    `;
};

// Send a single newsletter email to a recipient
const sendNewsletterEmail = async (recipient, subject, contentHtml) => {
    try {
        const transporter = createTransporter();
        if (!transporter) {
            console.log('❌ [Email] Cannot send newsletter - transporter not available');
            return false;
        }

        const baseUrl = siteUrl();
        const unsubscribeUrl = recipient._id ? `${baseUrl}/unsubscribe/${recipient._id}` : '';

        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: recipient.email,
            subject: subject,
            html: buildNewsletterHtml(subject, contentHtml, unsubscribeUrl)
        };

        await transporter.sendMail(mailOptions);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending newsletter to ${recipient.email}:`, error.message);
        return false;
    }
};

// ============= TEST FUNCTION =============

// Test email setup
const testEmailSetup = async () => {
    console.log('\n🔧 [Email] Testing email configuration...');
    console.log(`📧 [Email] EMAIL_HOST: ${process.env.EMAIL_HOST || 'not set'}`);
    console.log(`📧 [Email] EMAIL_PORT: ${process.env.EMAIL_PORT || 'not set'}`);
    console.log(`📧 [Email] EMAIL_USER: ${process.env.EMAIL_USER ? 'set' : 'not set'}`);
    console.log(`📧 [Email] EMAIL_PASS: ${process.env.EMAIL_PASS ? 'set' : 'not set'}`);
    console.log(`📧 [Email] EMAIL_FROM: ${process.env.EMAIL_FROM || 'not set'}`);
    console.log(`📧 [Email] ADMIN_EMAIL: ${process.env.ADMIN_EMAIL || 'not set'}`);
    
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log('\n❌ [Email] Email credentials missing!');
        return false;
    }
    
    return await testEmailConfig();
};

// ============= EXPORTS =============

// One-time sign-in code for admin two-step verification.
const sendAdminLoginOtp = async (user, code) => {
    console.log(`\n📧 [Email] Sending admin login code to: ${user.email}`);
    try {
        const transporter = createTransporter();
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: user.email,
            subject: `Your Found admin sign-in code: ${code}`,
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Admin sign-in code</title>
                    <style>
                        body { font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #0f172a; margin: 0; background: #f1f5f9; }
                        .container { max-width: 520px; margin: 0 auto; padding: 24px 12px; }
                        .card { background: #ffffff; border-radius: 14px; overflow: hidden; }
                        .header { background: #12334a; color: #fff; padding: 20px 28px; font-size: 18px; font-weight: 700; }
                        .header span { color: #f2a0a5; }
                        .content { padding: 24px 28px; }
                        .code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #12334a; background: #f1f5f9; border-radius: 12px; text-align: center; padding: 18px 0; margin: 18px 0; }
                        .muted { font-size: 13px; color: #64748b; }
                        .footer { padding: 16px 28px; font-size: 12px; color: #94a3b8; }
                    </style>
                </head>
                <body>
                    <div class="container">
                      <div class="card">
                        <div class="header">Found <span>Projects &amp; Realty</span></div>
                        <div class="content">
                            <p>Hello ${user.name},</p>
                            <p>Use this one-time code to finish signing in to your Found admin account:</p>
                            <div class="code">${code}</div>
                            <p class="muted">This code expires in 10 minutes and can be used once. Found staff will never ask you for it.</p>
                            <p class="muted">If you didn't just try to sign in, do not share this code — change your password and contact the team immediately.</p>
                        </div>
                        <div class="footer">&copy; ${new Date().getFullYear()} Found Projects &amp; Realty Limited. All rights reserved.</div>
                      </div>
                    </div>
                </body>
                </html>
            `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Admin login code sent to: ${user.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending admin login code:`, error.message);
        return false;
    }
};

// Email verification link for a new sign-up (agent or realtor).
const sendVerificationEmail = async (user, token) => {
    console.log(`\n📧 [Email] Sending agent verification email to: ${user.email}`);
    try {
        const transporter = createTransporter();
        if (!transporter) {
            console.log('❌ [Email] Cannot send email - transporter not available');
            return false;
        }
        const verifyLink = `${siteUrl()}/verify-email/${token}`;
        const mailOptions = {
            from: `"Found Projects" <${process.env.EMAIL_FROM || 'noreply@found.ng'}>`,
            to: user.email,
            subject: 'Verify your email to activate your Found account',
            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Verify your email</title>
                    <style>
                        body { font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #0f172a; margin: 0; background: #f1f5f9; }
                        .container { max-width: 560px; margin: 0 auto; padding: 24px 12px; }
                        .card { background: #ffffff; border-radius: 14px; overflow: hidden; }
                        .header { background: #12334a; color: #fff; padding: 20px 28px; font-size: 18px; font-weight: 700; }
                        .header span { color: #f2a0a5; }
                        .content { padding: 24px 28px; }
                        .btn { display: inline-block; background: #1b5e85; color: #fff; padding: 14px 30px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 16px; margin: 18px 0; }
                        .muted { font-size: 13px; color: #64748b; }
                        .footer { padding: 16px 28px; font-size: 12px; color: #94a3b8; }
                        a.plain { color: #1b5e85; word-break: break-all; }
                    </style>
                </head>
                <body>
                    <div class="container">
                      <div class="card">
                        <div class="header">Found <span>Projects &amp; Realty</span></div>
                        <div class="content">
                            <p>Hello ${user.name},</p>
                            <p>Welcome to Found! Please confirm your email address to activate your account and get started.</p>
                            <div style="text-align:center;">
                                <a href="${verifyLink}" class="btn">Verify my email</a>
                            </div>
                            <p class="muted">This link expires in 24 hours. If the button doesn't work, copy and paste this link into your browser:</p>
                            <p><a class="plain" href="${verifyLink}">${verifyLink}</a></p>
                            <p class="muted">If you didn't create a Found account, you can safely ignore this email.</p>
                        </div>
                        <div class="footer">&copy; ${new Date().getFullYear()} Found Projects &amp; Realty Limited. All rights reserved.</div>
                      </div>
                    </div>
                </body>
                </html>
            `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`✅ [Email] Agent verification email sent to: ${user.email}`);
        return true;
    } catch (error) {
        console.error(`❌ [Email] Error sending agent verification email:`, error.message);
        return false;
    }
};

const emailService = {
    // Welcome emails
    sendWelcomeEmailToRealtor,
    sendWelcomeEmailToAgent,
    sendAgentApprovalEmail,
    
    // Inquiry notifications
    sendInquiryNotificationToRealtor,
    sendInquiryNotificationToAgent,
    sendAdminInquiryNotification,

    // Admin account/property notifications
    sendAdminNewAccountNotification,
    sendAdminNewPropertyNotification,

    // Admin -> agent/realtor direct message
    sendAdminMessageToAgent,
    sendAdminMessageToRealtor,

    // Newsletter campaigns
    sendNewsletterEmail,
    buildNewsletterHtml,
    
    // Reply notifications
    sendInquiryReplyEmail,
    
    // Password reset
    sendPasswordResetEmail,

    // Admin two-step sign-in
    sendAdminLoginOtp,

    // Email verification (agent & realtor)
    sendVerificationEmail,
    sendAgentVerificationEmail: sendVerificationEmail,

    // Testing
    testEmailConfig,
    testEmailSetup,
};

export default emailService;
