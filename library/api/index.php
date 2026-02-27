<?php
/**
 * API Entry Point
 * Aspire Library Management System
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/ai_config.php';
require_once __DIR__ . '/middleware/Auth.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/BookController.php';
require_once __DIR__ . '/controllers/CirculationController.php';
require_once __DIR__ . '/controllers/ReservationController.php';
require_once __DIR__ . '/controllers/ReviewController.php';
require_once __DIR__ . '/controllers/AuditController.php';
require_once __DIR__ . '/controllers/AIController.php';

Auth::startSession();

$method = $_SERVER['REQUEST_METHOD'];

$authController        = new AuthController();
$bookController        = new BookController();
$circulationController = new CirculationController();
$reservationController = new ReservationController();
$reviewController      = new ReviewController();
$auditController       = new AuditController();
$aiController          = new AIController();

try {
    switch ($method) {

        // ===================================================================
        case 'GET':
        // ===================================================================
            $publicGetActions = ['me', 'logout', 'books', 'book', 'genres'];
            $action = $_GET['action'] ?? 'books';

            if (!in_array($action, $publicGetActions, true)) {
                Auth::requireLogin();
            }

            switch ($action) {

                // Auth
                case 'me':       echo $authController->me();       break;
                case 'logout':   echo $authController->logout();   break;
                case 'members':  echo $authController->getMembers(); break;

                // Books
                case 'books':    echo $bookController->getBooks();  break;
                case 'book':
                    $id = (int)($_GET['id'] ?? 0);
                    if (!$id) { http_response_code(400); echo json_encode(['success'=>false,'error'=>'ID required']); }
                    else echo $bookController->getBook($id);
                    break;
                case 'genres':      echo $bookController->getGenres();     break;
                case 'statistics':  echo $bookController->getStatistics(); break;

                // Circulation
                case 'checkouts':    echo $circulationController->getCheckouts();    break;

                // Reservations
                case 'reservations': echo $reservationController->getReservations(); break;

                // Reviews
                case 'reviews':      echo $reviewController->getReviews();           break;

                // Audit
                case 'audit_log':    echo $auditController->getLog();                break;

                // AI
                case 'ai_recommendations': echo $aiController->recommendations();   break;
                case 'ai_insights':        echo $aiController->readingInsights();    break;
                case 'ai_overdue_risk':    echo $aiController->overdueRisk();        break;

                default:
                    http_response_code(400);
                    echo json_encode(['success' => false, 'error' => "Unknown action: $action"]);
            }
            break;

        // ===================================================================
        case 'POST':
        // ===================================================================
            $data    = json_decode(file_get_contents('php://input'), true) ?? [];
            $action  = $data['action'] ?? '';

            $publicPostActions = ['login', 'sso_callback'];
            if (!in_array($action, $publicPostActions, true)) {
                Auth::requireLogin();
            }

            switch ($action) {

                // Auth
                case 'login':           echo $authController->login($data);         break;
                case 'sso_callback':    echo $authController->ssoCallback($data);   break;
                case 'create_user':     echo $authController->createUser($data);    break;

                // Books
                case 'create_book':     echo $bookController->createBook($data);    break;

                // Circulation
                case 'checkout':        echo $circulationController->checkout($data);  break;
                case 'checkin':         echo $circulationController->checkin($data);   break;
                case 'renew':           echo $circulationController->renew($data);     break;
                case 'pay_fine':        echo $circulationController->payFine($data);   break;

                // Reservations
                case 'reserve':         echo $reservationController->create($data);    break;
                case 'cancel_reservation': echo $reservationController->cancel($data); break;

                // Reviews
                case 'add_review':      echo $reviewController->addReview($data);      break;
                case 'delete_review':   echo $reviewController->deleteReview($data);   break;

                // AI
                case 'ai_summary':      echo $aiController->generateSummary($data);    break;
                case 'ai_chat':         echo $aiController->chat($data);               break;

                default:
                    http_response_code(400);
                    echo json_encode(['success' => false, 'error' => "Unknown action: $action"]);
            }
            break;

        // ===================================================================
        case 'PUT':
        // ===================================================================
            Auth::requireLogin();
            $data   = json_decode(file_get_contents('php://input'), true) ?? [];
            $action = $data['action'] ?? '';

            switch ($action) {
                case 'update_book':  echo $bookController->updateBook($data);    break;
                case 'update_user':  echo $authController->updateUser($data);    break;
                default:
                    http_response_code(400);
                    echo json_encode(['success' => false, 'error' => "Unknown PUT action: $action"]);
            }
            break;

        // ===================================================================
        case 'DELETE':
        // ===================================================================
            Auth::requireLogin();
            $data   = json_decode(file_get_contents('php://input'), true) ?? [];
            $action = $data['action'] ?? '';

            switch ($action) {
                case 'delete_book': echo $bookController->deleteBook($data);  break;
                case 'delete_user': echo $authController->deleteUser($data);  break;
                default:
                    http_response_code(400);
                    echo json_encode(['success' => false, 'error' => "Unknown DELETE action: $action"]);
            }
            break;

        default:
            http_response_code(405);
            echo json_encode(['success' => false, 'error' => 'Method not allowed.']);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Server error: ' . $e->getMessage(),
    ]);
}
