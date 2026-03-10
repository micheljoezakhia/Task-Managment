<?php

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

// Load PHPMailer classes (NO composer)
require_once __DIR__ . '/PHPMailer/src/Exception.php';
require_once __DIR__ . '/PHPMailer/src/PHPMailer.php';
require_once __DIR__ . '/PHPMailer/src/SMTP.php';

function getMailer(): PHPMailer
{
    $mail = new PHPMailer(true);

    // ----------------------------
    // SMTP SETTINGS
    // ----------------------------
    $mail->isSMTP();
    $mail->Host = "smtp.greenessencelebanon.com";
    $mail->SMTPAuth = true;
    $mail->Username = "michel@GreenEssenceLebanon.com";
    $mail->Password = "%hAq{j-]C#wp";
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port = 587;

    // ADD THESE LINES TO FIX SSL CERTIFICATE ISSUE
    $mail->SMTPOptions = array(
        'ssl' => array(
            'verify_peer' => false,
            'verify_peer_name' => false,
            'allow_self_signed' => true
        )
    );

    // ----------------------------
    // SENDER
    // ----------------------------
    $mail->setFrom(
        "michel@greenessencelebanon.com",
        "Green Essence"
    );

    // Email format
    $mail->isHTML(false); // plain text (safe)
    $mail->CharSet = 'UTF-8';

    return $mail;
}