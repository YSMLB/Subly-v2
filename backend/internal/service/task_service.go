package service

import (
	"errors"
	"fmt"
	"subly-v2/internal/domain"
	"time"
	"unicode/utf8"
)

type TaskService struct {
	Repo domain.TaskRepository
}

var ErrTaskNotFound = errors.New("задача не найдена")

func (s *TaskService) CreateTask(task domain.Task) (*domain.Task, error) {
	if task.Title == "" {
		return nil, errors.New("заголовок задачи не может быть пустым")
	}
	if utf8.RuneCountInString(task.Title) > 255 {
		return nil, errors.New("заголовок задачи длиннее 255 символов")
	}

	if task.DueDate.Before(time.Now()) && !task.DueDate.IsZero() {
		return nil, errors.New("дедлайн не может быть в прошлом")
	}

	if task.Status == "" {
		task.Status = domain.TaskStatusPending
	}
	if task.Priority == "" {
		task.Priority = domain.TaskPriorityMedium
	}
	task.CreatedAt = time.Now()
	task.UpdatedAt = time.Now()

	err := s.Repo.CreateTask(&task)
	if err != nil {
		return nil, err
	}

	return &task, nil
}

func (us *TaskService) UpdateStatus(id int, userID int, update domain.TaskUpdate) (*domain.Task, error) {
	if id <= 0 {
		return nil, errors.New("Такой задачи не существует!")
	}
	if userID <= 0 {
		return nil, errors.New("Такого пользователя не существует!")
	}

	task, err := us.Repo.GetTaskID(id)
	if err != nil {
		return nil, err
	}

	if task == nil || task.UserID != userID {
		return nil, ErrTaskNotFound
	}
	newStatus := update.Status
	if task.Status == domain.TaskStatusCancelled && newStatus == domain.TaskStatusCompleted {
		return nil, errors.New("Нельзя завершить отмененную задачу!")
	}
	if newStatus != "" && newStatus != task.Status {
		task.Status = newStatus
		task.Details.CompletedAt = ""
		if newStatus == domain.TaskStatusCompleted {
			task.Details.CompletedAt = update.CompletedAt
		}
	}
	if update.Pinned != nil {
		task.Details.Pinned = *update.Pinned
	}
	err = us.Repo.UpdateTask(task)
	if err != nil {
		return nil, err
	}

	return task, nil
}

func (gtid *TaskService) GetTaskID(id int) (*domain.Task, error) {
	if id <= 0 {
		return nil, errors.New("Такого пользователя не существует!")
	}

	task, err := gtid.Repo.GetTaskID(id)
	if err != nil {
		return nil, err
	}
	return task, nil
	//if task.UserID == 0{
	//	return 0, errors.New("Такого пользователя не существует!")
	//}
	//
	//err := gtid.Repo.GetTaskID(task)
	//if err != nil{
	//	return 0, err
	//}
	//return task.ID, nil
}

func (dt *TaskService) DeleteTask(taskID int, userID int) error {
	if taskID <= 0 {
		return errors.New("Такой задачи не существует!")
	}
	if userID <= 0 {
		return errors.New("Такого пользователя не существует!")
	}

	task, err := dt.Repo.GetTaskID(taskID)
	if err != nil {
		return err
	}
	if task == nil || task.UserID != userID {
		return ErrTaskNotFound
	}

	err = dt.Repo.DeleteTask(task.ID)
	if err != nil {
		return err
	}

	return nil
}

func (gl *TaskService) GetList(userID int) ([]domain.Task, error) {
	if userID <= 0 {
		return nil, errors.New("Такого пользователя не сущетсвует!")
	}
	task, err := gl.Repo.GetList(userID)
	if err != nil {
		fmt.Println("error", err)
		return nil, err
	}
	return task, nil
}
