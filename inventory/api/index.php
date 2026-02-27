<?php
/**
 * API Entry Point
 * Handles all inventory API requests
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/ai_config.php';
require_once __DIR__ . '/middleware/Auth.php';
require_once __DIR__ . '/controllers/InventoryController.php';
require_once __DIR__ . '/controllers/AIAnalysisController.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/AuditController.php';

Auth::startSession();

// Get request method and endpoint
$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$pathParts = explode('/', trim($path, '/'));

// Initialize controllers
$controller      = new InventoryController();
$aiController    = new AIAnalysisController();
$authController  = new AuthController();
$auditController = new AuditController();

// Route the request
try {
    switch ($method) {
        case 'GET':
            // Public GET actions that do not require a session
            $publicGetActions = ['me', 'logout'];
            if (!isset($_GET['action']) || !in_array($_GET['action'], $publicGetActions)) {
                Auth::requireLogin();
            }
            if (isset($_GET['action'])) {
                switch ($_GET['action']) {
                    case 'me':
                        echo $authController->me();
                        break;
                    case 'logout':
                        echo $authController->logout();
                        break;
                    case 'users':
                        echo $authController->getUsers();
                        break;
                    case 'audit_log':
                        echo $auditController->getLog();
                        break;
                    case 'items':
                        echo $controller->getAllItems();
                        break;
                    case 'item':
                        if (isset($_GET['id'])) {
                            echo $controller->getItem($_GET['id']);
                        } else {
                            http_response_code(400);
                            echo json_encode(['success' => false, 'error' => 'Item ID required']);
                        }
                        break;
                    case 'categories':
                        echo $controller->getCategories();
                        break;
                    case 'statistics':
                        echo $controller->getStatistics();
                        break;
                    case 'ai_analysis':
                        $aiController->analyze();
                        break;
                    default:
                        http_response_code(400);
                        echo json_encode(['success' => false, 'error' => 'Invalid action']);
                }
            } else {
                echo $controller->getAllItems();
            }
            break;
            
        case 'POST':
            $data = json_decode(file_get_contents('php://input'), true) ?? [];
            // 'login' is the only public POST action
            if (!isset($data['action']) || $data['action'] !== 'login') {
                Auth::requireLogin();
            }
            if (isset($data['action'])) {
                switch ($data['action']) {
                    case 'login':
                        echo $authController->login($data);
                        break;
                    case 'create':
                        Auth::requireRole(['admin', 'manager']);
                        echo $controller->createItem($data);
                        break;
                    default:
                        http_response_code(400);
                        echo json_encode(['success' => false, 'error' => 'Invalid action']);
                }
            } else {
                echo $controller->createItem($data);
            }
            break;
            
        case 'PUT':
            Auth::requireRole(['admin', 'manager']);
            $data = json_decode(file_get_contents('php://input'), true);
            if (isset($data['id'])) {
                echo $controller->updateItem($data['id'], $data);
            } else {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Item ID required']);
            }
            break;
            
        case 'DELETE':
            Auth::requireRole(['admin', 'manager']);
            $data = json_decode(file_get_contents('php://input'), true);
            if (isset($data['id'])) {
                echo $controller->deleteItem($data['id']);
            } else {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Item ID required']);
            }
            break;
            
        default:
            http_response_code(405);
            echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
