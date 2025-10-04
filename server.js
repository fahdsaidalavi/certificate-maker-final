const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const puppeteer = require('puppeteer');
const fs = require('fs');
const QRCode = require('qrcode'); // 1. Import QRCode library

const app = express();

app.use(cors());
app.use(express.json());

/**
 * Creates a PDF certificate, now with a dynamic QR code.
 * @param {string} name - The name of the recipient.
 * @param {string} course - The name of the course.
 * @returns {Buffer} - A buffer containing the generated PDF data.
 */
async function createCertificatePdf(name, course) {
    console.log("Reading certificate template...");
    const templateHtml = fs.readFileSync('certificate_template.html', 'utf8');

    // 2. Get the current date and format it
    const date = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    // 3. Create the data string and generate the QR code
    const qrData = `Name: ${name}\nCourse: ${course}\nDate: ${date}`;
    const qrCodeImage = await QRCode.toDataURL(qrData);
    console.log("QR Code generated.");

    // 4. Replace all placeholders (name, course, date, and QR code)
    const finalHtml = templateHtml
        .replace('{{NAME}}', name)
        .replace('{{COURSE}}', course)
        .replace('{{DATE}}', date)
        .replace('{{QR_CODE}}', qrCodeImage);

    console.log("Launching Puppeteer to create PDF...");
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
    const page = await browser.newPage();
    
    await page.setContent(finalHtml, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' }
    });

    await browser.close();
    console.log("PDF created successfully.");
    return pdfBuffer;
}


app.post('/send-certificate', async (req, res) => {
    const { name, course, email } = req.body;
    console.log(`Request received for: ${name}, ${course}, ${email}`);

    try {
        const certificatePdf = await createCertificatePdf(name, course);

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: 'hashinclude.er@gmail.com',
                pass: 'gghtzcqniqtnjbrp'
            }
        });

        const mailOptions = {
            from: 'hashinclude.er@gmail.com',
            to: email,
            subject: `Your Certificate for "${course}"!`,
            text: `Hi ${name},\n\nCongratulations on completing the course! Your personalized certificate is attached to this email.\n\nBest regards,\nCertifyMe`,
            attachments: [{
                filename: `Certificate-${name.replace(/\s/g, '_')}.pdf`,
                content: certificatePdf,
                contentType: 'application/pdf'
            }]
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Email with PDF attachment sent successfully!');
        console.log('Nodemailer response:', info);
        res.status(200).json({ message: 'Certificate sent successfully!' });

    } catch (error) {
        console.error('!!! FAILED TO PROCESS REQUEST !!!');
        console.error('Error:', error);
        res.status(500).json({ message: 'Failed to generate or send certificate.' });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

